import https from 'node:https';
import tls from 'node:tls';
import { createHash } from 'node:crypto';

const REFRESH_MARGIN_S = 300;
const REQUEST_TIMEOUT_MS = 120_000;

/** Reads the certificate the host serves. Self-signed is normal here, so it is pinned instead of trusted blindly. */
export function readServerCertificate(url) {
  const { hostname, port } = new URL(url);
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      { host: hostname, port: Number(port || 443), servername: /^[\d.]+$|:/.test(hostname) ? '' : hostname, rejectUnauthorized: false, timeout: 15_000 },
      () => {
        const cert = socket.getPeerX509Certificate();
        const trusted = socket.authorized;
        socket.end();
        if (!cert) return reject(new Error('The host sent no certificate.'));
        const spki = createHash('sha256').update(cert.publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
        resolve({ trusted, fingerprint: cert.fingerprint256, spki, pem: cert.toString() });
      },
    );
    socket.on('timeout', () => socket.destroy(new Error('The host does not answer.')));
    socket.on('error', reject);
  });
}

/** Accepts exactly one certificate, for exactly one host. No bytes are sent before it is checked. */
class PinnedAgent extends https.Agent {
  constructor(fingerprint) {
    super({ keepAlive: true, maxSockets: 6 });
    this.fingerprint = fingerprint;
  }

  createConnection(options, callback) {
    let settled = false;
    const done = (error, socket) => {
      if (settled) return;
      settled = true;
      callback(error, socket);
    };
    const socket = tls.connect({ ...options, rejectUnauthorized: false }, () => {
      if (socket.getPeerX509Certificate()?.fingerprint256 === this.fingerprint) return done(null, socket);
      socket.destroy();
      done(new Error('The certificate of the lab host changed during the run.'));
    });
    socket.on('error', done);
    return undefined;
  }
}

/** Sends API requests to the lab box from Node, over the pinned connection. */
export class LabBackend {
  constructor(baseUrl, certificate) {
    this.origin = new URL(baseUrl).origin;
    this.agent = certificate.trusted ? new https.Agent({ keepAlive: true, maxSockets: 6 }) : new PinnedAgent(certificate.fingerprint);
  }

  request({ method, path, headers = {}, body }) {
    return new Promise((resolve, reject) => {
      const payload = body === undefined || body === null || body.length === 0 ? undefined : Buffer.from(body);
      const request = https.request(
        `${this.origin}${path}`,
        {
          method,
          agent: this.agent,
          timeout: REQUEST_TIMEOUT_MS,
          headers: { accept: 'application/json', ...headers, ...(payload ? { 'content-length': payload.length } : {}) },
        },
        (response) => {
          const chunks = [];
          response.on('data', (chunk) => chunks.push(chunk));
          response.on('error', reject);
          response.on('end', () =>
            resolve({
              status: response.statusCode ?? 0,
              contentType: response.headers['content-type'] ?? 'application/json',
              body: Buffer.concat(chunks),
            }),
          );
        },
      );
      request.on('timeout', () => request.destroy(new Error(`No answer in ${REQUEST_TIMEOUT_MS / 1000} s`)));
      request.on('error', reject);
      request.end(payload);
    });
  }

  close() {
    this.agent.destroy();
  }
}

export class ApiError extends Error {
  constructor(method, path, status, message) {
    super(`${method} ${path} -> ${status}${message ? `: ${message}` : ''}`);
    this.status = status;
  }
}

export class SignInRefused extends Error {
  constructor() {
    super('pfSense refused the sign-in.');
  }
}

export const parseJson = (buffer) => {
  try {
    return JSON.parse(buffer.toString('utf8'));
  } catch {
    return undefined;
  }
};

/**
 * Holds the credentials and the current token, both in private fields only. Every API call of the
 * run goes through `send`, which adds the token and signs in again when it is about to expire (or
 * the box refuses it), so the recorded browser never sees either.
 */
export class Session {
  #username;
  #password;
  #token;
  #expiresAt = 0;
  #signingIn;
  #refused = false;

  constructor({ backend, username, password, secrets }) {
    this.backend = backend;
    this.secrets = secrets;
    this.#username = username;
    this.#password = password;
    this.renewals = 0;
  }

  /** Lets the sign-in page test type the credentials without exposing them on the object. */
  withCredentials(action) {
    return action(this.#username, this.#password);
  }

  adopt(token, now = Date.now()) {
    this.secrets.add(token);
    this.#token = token;
    const exp = parseJson(Buffer.from(token.split('.')[1] ?? '', 'base64url'))?.exp;
    const lifetime = Number.isFinite(exp) ? exp - now / 1000 : 3600;
    // A box whose clock is off would give nonsense; its tokens live an hour.
    this.#expiresAt = now + (lifetime > 0 && lifetime <= 86_400 ? lifetime : 3600) * 1000;
  }

  forget() {
    this.#username = this.#password = this.#token = undefined;
  }

  async #renew() {
    // pfSense locks out an address after a few failed sign-ins, so a refusal is never retried.
    if (this.#refused) throw new SignInRefused();
    this.#signingIn ??= (async () => {
      const basic = Buffer.from(`${this.#username}:${this.#password}`, 'utf8').toString('base64');
      const response = await this.backend.request({ method: 'POST', path: '/api/v2/auth/jwt', headers: { authorization: `Basic ${basic}` } });
      const token = parseJson(response.body)?.data?.token;
      if (response.status === 401 || response.status === 403) {
        this.#refused = true;
        throw new SignInRefused();
      }
      if (!token) throw new ApiError('POST', '/auth/jwt', response.status, 'no token in the answer');
      this.adopt(token);
      this.renewals += 1;
    })().finally(() => {
      this.#signingIn = undefined;
    });
    return this.#signingIn;
  }

  /** Raw call with the token added; a 401 renews the token once. */
  async send(request, now = Date.now()) {
    if (!this.#token || this.#expiresAt - now < REFRESH_MARGIN_S * 1000) await this.#renew();
    const attempt = () => {
      const used = this.#token;
      return this.backend
        .request({ ...request, headers: { ...request.headers, authorization: `Bearer ${used}` } })
        .then((response) => ({ response, used }));
    };
    let { response, used } = await attempt();
    if (response.status === 401) {
      // Another request may have renewed it meanwhile.
      if (used === this.#token) await this.#renew();
      ({ response } = await attempt());
    }
    return response;
  }

  async call(method, apiPath, { query = {}, body } = {}) {
    const search = new URLSearchParams(query).toString();
    const response = await this.send({
      method,
      path: `/api/v2${apiPath}${search ? `?${search}` : ''}`,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = parseJson(response.body);
    if (response.status >= 400) throw new ApiError(method, apiPath, response.status, json?.message);
    return json?.data;
  }

  async list(apiPath) {
    const data = await this.call('GET', apiPath);
    return Array.isArray(data) ? data : [];
  }
}
