import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { gateAdapter } from '../sessionGate';

const request = (url: string, token: string | null = 'abc'): InternalAxiosRequestConfig => ({
  url,
  headers: new AxiosHeaders(token ? { Authorization: `Bearer ${token}` } : {}),
});

const refused = () =>
  Promise.reject(new AxiosError('refused', undefined, undefined, undefined, { status: 401 } as AxiosResponse));

function setup(answer: () => Promise<AxiosResponse>) {
  let token: string | null = 'abc';
  const send = vi.fn(answer);
  const gate = gateAdapter(send, { currentToken: () => token, onRefused: () => (token = null) });
  return { send, gate };
}

describe('gateAdapter', () => {
  it('spends one request on a dead session', async () => {
    const { send, gate } = setup(refused);

    await Promise.allSettled(['/a', '/b', '/c'].map((url) => gate(request(url))));
    await expect(gate(request('/d'))).rejects.toThrow('Signed out');

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends the held requests once the session is accepted', async () => {
    const { send, gate } = setup(() => Promise.resolve({ status: 200 } as AxiosResponse));

    await Promise.all(['/a', '/b', '/c'].map((url) => gate(request(url))));

    expect(send).toHaveBeenCalledTimes(3);
  });

  it('sends nothing without a session, except the sign-in', async () => {
    const { send, gate } = setup(() => Promise.resolve({ status: 200 } as AxiosResponse));

    await expect(gate(request('/a', null))).rejects.toThrow('Signed out');
    await gate(request('/auth/jwt', null));

    expect(send).toHaveBeenCalledTimes(1);
  });
});
