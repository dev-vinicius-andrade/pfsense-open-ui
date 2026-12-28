import { beforeEach, describe, it, expect, vi } from 'vitest';
import { EMPTY_KEY_FORM, checkAuthorityForm, checkKeyForm, toKeyAndSubject } from '../certificateForm';

const filled = { ...EMPTY_KEY_FORM, descr: 'Home CA', dn_commonname: 'home-ca' };
const place = { dn_country: 'US', dn_state: 'State', dn_city: 'City', dn_organization: 'Lab', dn_organizationalunit: 'Unit' };

/** The API modules against the demo store, which validates like the real REST API. */
async function load() {
  vi.stubEnv('VITE_DEMO_MODE', 'true');
  vi.resetModules();
  return { ...(await import('@/api/modules/certificates')), system: await import('@/api/modules/system') };
}

beforeEach(() => vi.unstubAllEnvs());

describe('certificate forms', () => {
  it('sends the key, subject and lifetime, leaving empty parts out', () => {
    expect(toKeyAndSubject({ ...filled, lifetime: '825' })).toEqual({
      descr: 'Home CA', dn_commonname: 'home-ca', keytype: 'RSA', keylen: 2048, digest_alg: 'sha256', lifetime: 825,
    });
  });

  it('asks an authority, and only an authority, for every name field', () => {
    expect(Object.keys(checkAuthorityForm(filled))).toEqual(Object.keys(place));
    expect(checkAuthorityForm({ ...filled, ...place })).toEqual({});
    expect(checkKeyForm(filled)).toEqual({});
  });

  it('refuses a lifetime that is not a number of days', () => {
    expect(checkKeyForm({ ...filled, lifetime: '0' }).lifetime).toBeDefined();
    expect(checkKeyForm(filled)).toEqual({});
  });
});

describe('certificate management against the demo firewall', () => {
  it('creates an authority, issues from it, revokes, restores and deletes', async () => {
    const {
      system, createRevocationList, deleteAuthority, exportPkcs12, fetchAuthorities, fetchRevocationLists, generateAuthority,
      generateCertificate, renewCertificate, revokeCertificate, signRequest, unrevokeCertificate,
    } = await load();
    await generateAuthority({ ...toKeyAndSubject({ ...filled, ...place }), trust: true, randomserial: true, is_intermediate: false });
    const ca = (await fetchAuthorities()).find((a) => a.descr === 'Home CA')!;
    expect(ca).toMatchObject({ trust: true, caref: null });
    expect(ca).not.toHaveProperty('prv');

    await generateCertificate({
      ...toKeyAndSubject({ ...filled, descr: 'nas' }), caref: ca.refid, type: 'server', dn_dns_sans: ['nas.home'], dn_ip_sans: [],
    });
    await signRequest({
      descr: 'printer', caref: ca.refid, csr: 'request', digest_alg: 'sha256', lifetime: 398, type: 'server', dn_dns_sans: [], dn_ip_sans: [],
    });
    const certificates = (await system.fetchCertificates()).data;
    const nas = certificates.find((c) => c.descr === 'nas')!;
    // A request signed here brings no key with it.
    expect(certificates.find((c) => c.descr === 'printer')!.has_key).toBe(false);
    expect(nas.has_key).toBe(true);
    await renewCertificate(nas.refid, { reusekey: true, reuseserial: false, strictsecurity: false });
    expect((await exportPkcs12(nas.refid, 'x')).size).toBeGreaterThan(0);

    await createRevocationList({ descr: 'Home CRL', caref: ca.refid, method: 'internal', lifetime: 730 });
    const list = async () => (await fetchRevocationLists()).find((l) => l.descr === 'Home CRL')!;
    await revokeCertificate((await list()).id, nas.refid, 1);
    expect((await list()).cert).toMatchObject([{ certref: nas.refid, reason: 1 }]);
    await unrevokeCertificate((await list()).id, 0);
    expect((await list()).cert).toEqual([]);

    await deleteAuthority((await fetchAuthorities()).find((a) => a.refid === ca.refid)!.id);
    expect((await fetchAuthorities()).map((a) => a.refid)).not.toContain(ca.refid);
  });
});
