import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Paper, Stack, Typography } from '@mui/material';
import { get } from '@/api/client';
import type { ApiResponse } from '@/api/types';
import { fetchList, packageQueryKeys, saveSettings, type Item } from '@/api/modules/packageServices';
import { retryUnlessClientError } from '@/api/modules/services';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { SettingsForm } from '@/components/shared/SettingsForm';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { ObjectSection } from './ObjectSection';
import { SettingsGate } from './SettingsGate';
import {
  aclFields, actionFields, addressFields, BACKEND, DNS_RESOLVER, EMAIL_MAILER, errorFileFields, EXPRESSIONS, FILE,
  frontendCertificateFields, frontendFields, haproxySettingsFields, SERVER, toBody, toValues,
} from './specs';

const BASE = '/services/haproxy';
const KEY = packageQueryKeys.haproxy;
const FRONTENDS = `${BASE}/frontends`;
const BACKENDS = `${BASE}/backends`;

type Options = [string, string][];

function useList(path: string) {
  return useQuery({ queryKey: [...KEY, 'all', path], queryFn: () => fetchList(path), retry: retryUnlessClientError }).data?.data ?? [];
}

/** Lists owned by another part of pfSense; their ids can be names, so they are read as they come. */
function useChoices(path: string, option: (row: Record<string, unknown>) => [string, string] | null): Options {
  const { data } = useQuery({
    queryKey: ['haproxy-choices', path],
    queryFn: () => get<ApiResponse<Record<string, unknown>[]>>(path),
    retry: retryUnlessClientError,
  });
  return (data?.data ?? []).map(option).filter((o): o is [string, string] => !!o);
}

const names = (items: Item[]) => items.map((i) => String(i.name));
const count = (item: Item, key: string) => ((item[key] ?? []) as unknown[]).length;

function ErrorFiles({ list, path, parentId, files, onChanged }: {
  list: string; path: string; parentId: number; files: string[]; onChanged: () => void;
}) {
  return (
    <ObjectSection
      title="Error Files" noun="Error File" queryKey={KEY} list={list} path={path} fields={errorFileFields(files)}
      child={{ key: list === BACKENDS ? 'errorfiles' : 'a_errorfiles', parentId }} onChanged={onChanged}
      columns={[['Status code', (e) => String(e.errorcode)], ['File', (e) => String(e.errorfile)]]}
    />
  );
}

function AclsAndActions({ owner, parent, expressions, onChanged }: {
  owner: 'frontend' | 'backend'; parent: Item; expressions?: string[]; onChanged: () => void;
}) {
  const front = owner === 'frontend';
  const list = front ? FRONTENDS : BACKENDS;
  return (
    <>
      <ObjectSection
        title="Access Control Lists" noun="ACL" queryKey={KEY} list={list} path={`${BASE}/${owner}/acl`} fields={aclFields(expressions)}
        child={{ key: front ? 'ha_acls' : 'acls', parentId: parent.id }} onChanged={onChanged}
        columns={[['Name', (a) => String(a.name)], ['Expression', (a) => `${a.not ? 'not ' : ''}${a.expression}`], ['Value', (a) => String(a.value)]]}
      />
      <ObjectSection
        title="Actions" noun="Action" queryKey={KEY} list={list} path={`${BASE}/${owner}/action`} fields={actionFields(owner)}
        child={{ key: front ? 'a_actionitems' : 'actions', parentId: parent.id }} onChanged={onChanged}
        columns={[
          ['Action', (a) => String(a.action)],
          ['Target', (a) => String((front ? a.backend : a.server) || '-')],
          ['Condition', (a) => String(a.acl)],
        ]}
      />
    </>
  );
}

function Frontends({ files, onChanged }: { files: string[]; onChanged: () => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const backends = useList(BACKENDS);
  const current = useList(FRONTENDS).find((f) => f.id === selected);
  const certificates = useChoices('/system/certificates', (c) => [String(c.refid), String(c.descr)]);
  const interfaces = useChoices('/interfaces', (i) => [String(i.id), String(i.descr || i.id)]);
  const addresses = interfaces.flatMap(([id, label]): Options => [[`${id}_ipv4`, `${label} IPv4`], [`${id}_ipv6`, `${label} IPv6`]]);
  return (
    <>
      <ObjectSection
        title="Frontends" noun="Frontend" queryKey={KEY} list={FRONTENDS} path={`${BASE}/frontend`}
        fields={frontendFields(names(backends), certificates)} onChanged={onChanged}
        columns={[
          ['Name', (f) => String(f.name)],
          ['Type', (f) => String(f.type)],
          ['Listens on', (f) => ((f.a_extaddr ?? []) as Item[]).map((a) => `${a.extaddr === 'custom' ? a.extaddr_custom : a.extaddr}:${a.extaddr_port ?? ''}`).join(', ') || '-'],
          ['Backend', (f) => String(f.backend_serverpool ?? '-')],
          ['Status', (f) => String(f.status)],
          ['', (f) => <Button size="small" onClick={() => setSelected(f.id)}>Addresses and rules</Button>],
        ]}
      />
      {current && (
        <Stack spacing={2} sx={{ pl: 2 }}>
          <Typography variant="subtitle1">Frontend {String(current.name)}</Typography>
          <ObjectSection
            title="Listen Addresses" noun="Address" queryKey={KEY} list={FRONTENDS} path={`${BASE}/frontend/address`}
            child={{ key: 'a_extaddr', parentId: current.id }} fields={addressFields(addresses)} onChanged={onChanged}
            columns={[
              ['Address', (a) => String(a.extaddr === 'custom' ? a.extaddr_custom : a.extaddr)],
              ['Port', (a) => String(a.extaddr_port ?? '-')],
              ['SSL', (a) => (a.extaddr_ssl ? 'yes' : 'no')],
            ]}
          />
          <AclsAndActions owner="frontend" parent={current} expressions={EXPRESSIONS[String(current.type)]} onChanged={onChanged} />
          <ObjectSection
            title="Additional Certificates" noun="Certificate" queryKey={KEY} list={FRONTENDS} path={`${BASE}/frontend/certificate`}
            child={{ key: 'ha_certificates', parentId: current.id }} fields={frontendCertificateFields(certificates)} onChanged={onChanged}
            columns={[['Certificate', (c) => certificates.find(([v]) => v === c.ssl_certificate)?.[1] ?? String(c.ssl_certificate)]]}
          />
          <ErrorFiles list={FRONTENDS} path={`${BASE}/frontend/error_file`} parentId={current.id} files={files} onChanged={onChanged} />
        </Stack>
      )}
    </>
  );
}

function Backends({ files, onChanged }: { files: string[]; onChanged: () => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const current = useList(BACKENDS).find((b) => b.id === selected);
  return (
    <>
      <ObjectSection
        title="Backends" noun="Backend" queryKey={KEY} list={BACKENDS} path={`${BASE}/backend`} fields={BACKEND} onChanged={onChanged}
        columns={[
          ['Name', (b) => String(b.name)],
          ['Balance', (b) => String(b.balance || '-')],
          ['Health check', (b) => String(b.check_type)],
          ['Servers', (b) => count(b, 'servers')],
          ['', (b) => <Button size="small" onClick={() => setSelected(b.id)}>Servers and rules</Button>],
        ]}
      />
      {current && (
        <Stack spacing={2} sx={{ pl: 2 }}>
          <Typography variant="subtitle1">Backend {String(current.name)}</Typography>
          <ObjectSection
            title="Servers" noun="Server" queryKey={KEY} list={BACKENDS} path={`${BASE}/backend/server`}
            child={{ key: 'servers', parentId: current.id }} fields={SERVER} onChanged={onChanged}
            columns={[['Name', (s) => String(s.name)], ['Address', (s) => `${s.address}:${s.port}`], ['Mode', (s) => String(s.status)], ['Weight', (s) => String(s.weight)]]}
          />
          <AclsAndActions owner="backend" parent={current} onChanged={onChanged} />
          <ErrorFiles list={BACKENDS} path={`${BASE}/backend/error_file`} parentId={current.id} files={files} onChanged={onChanged} />
        </Stack>
      )}
    </>
  );
}

/** DNS resolvers and e-mail mailers live inside the settings object. */
function SettingsChildren({ onChanged }: { onChanged: () => void }) {
  const child = (title: string, noun: string, key: string, path: string, fields: typeof DNS_RESOLVER, server: string, port: string) => (
    <ObjectSection
      title={title} noun={noun} queryKey={KEY} list={`${BASE}/settings`} path={`${BASE}/settings/${path}`} fields={fields}
      within={key} onChanged={onChanged}
      columns={[['Name', (r) => String(r.name)], ['Server', (r) => `${r[server]}:${r[port]}`]]}
    />
  );
  return (
    <>
      {child('DNS Resolvers', 'DNS Resolver', 'dns_resolvers', 'dns_resolver', DNS_RESOLVER, 'server', 'port')}
      {child('E-mail Mailers', 'Mailer', 'email_mailers', 'email_mailer', EMAIL_MAILER, 'mailserver', 'mailserverport')}
    </>
  );
}

function Content({ settings, showSettings, showFiles }: { settings: Record<string, unknown>; showSettings: boolean; showFiles: boolean }) {
  const queryClient = useQueryClient();
  const onChanged = () => void queryClient.invalidateQueries({ queryKey: KEY });
  const applied = useQuery({
    queryKey: [...KEY, 'apply'], queryFn: () => get<ApiResponse<{ applied: boolean }>>(`${BASE}/apply`), retry: retryUnlessClientError,
  });
  const apply = useApplyChanges({ endpoint: `${BASE}/apply`, invalidateKeys: [[...KEY]] });
  const files = names(useList(`${BASE}/files`));
  const carp = useChoices('/firewall/virtual_ips', (v) => (v.mode === 'carp' ? [String(v.subnet), `${v.subnet} ${v.descr ?? ''}`] : null));
  const fields = haproxySettingsFields(carp);
  return (
    <Stack spacing={2}>
      <PendingChangesBanner hasChanges={applied.data?.data.applied === false} onApply={() => apply.mutate()} isApplying={apply.isPending} />
      <Frontends files={files} onChanged={onChanged} />
      <Backends files={files} onChanged={onChanged} />
      {showSettings && (
        <>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6">General Settings</Typography>
            <SettingsForm
              fields={fields}
              initial={toValues(fields, settings)}
              save={(values) => saveSettings(`${BASE}/settings`, toBody(fields, values))}
              onSaved={onChanged}
            />
          </Paper>
          <SettingsChildren onChanged={onChanged} />
        </>
      )}
      {showFiles && (
        <ObjectSection
          title="Files" noun="File" queryKey={KEY} list={`${BASE}/files`} path={`${BASE}/file`} fields={FILE} onChanged={onChanged}
          columns={[['Name', (f) => String(f.name)], ['Type', (f) => String(f.type || '-')]]}
        />
      )}
    </Stack>
  );
}

/** Services > HAProxy. */
export function HaproxySection({ showSettings = true, showFiles = true }: { showSettings?: boolean; showFiles?: boolean }) {
  return (
    <SettingsGate title="HAProxy" queryKey={KEY} path={`${BASE}/settings`}>
      {(settings) => <Content settings={settings} showSettings={showSettings} showFiles={showFiles} />}
    </SettingsGate>
  );
}
