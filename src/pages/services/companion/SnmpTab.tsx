import { Typography } from '@mui/material';
import { MISC_PATHS, type SnmpSettings } from '@/api/modules/miscServices';
import { CompanionForm } from './CompanionForm';
import { Check, MultiSelect, Row, Select, Text } from './fields';

const MODULES: [name: 'mibii' | 'netgraph' | 'pf' | 'hostres' | 'bridge' | 'ucd' | 'regex', label: string][] = [
  ['mibii', 'MibII'], ['netgraph', 'Netgraph'], ['pf', 'PF'], ['hostres', 'Host Resources'],
  ['bridge', 'Bridge'], ['ucd', 'UCD'], ['regex', 'Regex'],
];

export function SnmpTab() {
  return (
    <CompanionForm<SnmpSettings> path={MISC_PATHS.snmp} title="SNMP">
      {(v, change) => (
        <>
          <Check label="Enable SNMP Daemon" checked={v.enable} onChange={(enable) => change({ enable })} />
          <Row>
            <Text label="Polling Port" value={v.pollport} onChange={(pollport) => change({ pollport })} />
            <Text label="System Location" value={v.syslocation} onChange={(syslocation) => change({ syslocation })} />
            <Text label="System Contact" value={v.syscontact} onChange={(syscontact) => change({ syscontact })} />
          </Row>
          <Row>
            <Text
              label="Read Community String"
              type="password"
              value={v.rocommunity ?? ''}
              onChange={(rocommunity) => change({ rocommunity })}
              helperText={v.has_rocommunity ? 'Set. Leave empty to keep it.' : 'Not set'}
            />
          </Row>
          <Check label="Enable SNMP Traps" checked={v.trapenable} onChange={(trapenable) => change({ trapenable })} />
          {v.trapenable && (
            <Row>
              <Text label="Trap Server" value={v.trapserver} onChange={(trapserver) => change({ trapserver })} />
              <Text label="Trap Server Port" value={v.trapserverport} onChange={(trapserverport) => change({ trapserverport })} />
              <Text
                label="Trap String"
                type="password"
                value={v.trapstring ?? ''}
                onChange={(trapstring) => change({ trapstring })}
                helperText={v.has_trapstring ? 'Set. Leave empty to keep it.' : 'Not set'}
              />
            </Row>
          )}
          <Typography variant="subtitle1">Modules</Typography>
          <Row>
            {MODULES.map(([name, label]) => (
              <Check key={name} label={label} checked={v[name]} onChange={(on) => change({ [name]: on })} />
            ))}
          </Row>
          <Row>
            <Select
              label="Internet Protocol"
              value={v.ipprotocol}
              onChange={(ipprotocol) => change({ ipprotocol })}
              options={[['inet', 'IPv4'], ['inet6', 'IPv6'], ['inet46', 'IPv4 and IPv6']]}
            />
            <MultiSelect
              label="Listen On"
              value={v.bindip}
              onChange={(bindip) => change({ bindip })}
              options={v.bind_choices.map((c) => [c.value, c.label])}
              helperText="Nothing selected means all"
            />
          </Row>
        </>
      )}
    </CompanionForm>
  );
}
