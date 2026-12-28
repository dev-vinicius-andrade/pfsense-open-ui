import { Box } from '@mui/material';
import { MISC_PATHS, type GpsSettings, type PpsSettings } from '@/api/modules/miscServices';
import { CompanionForm } from './CompanionForm';
import { Check, MultiSelect, Row, Select, Text, type Option } from './fields';

const GPS_TYPES: Option[] = ['Custom', 'Default', 'Generic', 'Garmin', 'MediaTek', 'SiRF', 'U-Blox', 'SureGPS'].map((t) => [t, t]);
const SPEEDS: Option[] = [
  ['', '4800 (default)'], ['16', '9600'], ['32', '19200'], ['48', '38400'], ['64', '57600'], ['80', '115200'],
  ['autoset', 'Autoset'], ['autoalways', 'Always Auto'],
];
const NMEA: Option[] = [['1', 'RMC'], ['2', 'GGA'], ['4', 'GLL'], ['8', 'ZDA or ZDG']];
/** The poll intervals ntpd takes, as powers of two seconds. */
const POLLS: Option[] = [
  ['', 'Default'],
  ...Array.from({ length: 15 }, (_, i): Option => [String(i + 3), `${i + 3} (${2 ** (i + 3)} seconds)`]),
  ['omit', 'Omit (do not set)'],
];

const ports = (names: string[]): Option[] => [['', 'None'], ...names.map((p): Option => [p, p])];

export function NtpClocksTab() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <CompanionForm<GpsSettings> path={MISC_PATHS.gps} title="Serial GPS" intro="A GPS on a serial port as a reference clock. Choosing a type does not fill in its commands: enter them below if the GPS needs any.">
        {(v, change) => {
          const mask = Number(v.nmea) || 0;
          return (
            <>
              <Row>
                <Select label="GPS Type" value={v.type} options={GPS_TYPES} onChange={(type) => change({ type })} />
                <Select label="Serial Port" value={v.port} options={ports(v.ports)} onChange={(port) => change({ port })} />
                <Select label="Speed" value={v.speed === '0' ? '' : v.speed} options={SPEEDS} onChange={(speed) => change({ speed })} />
                <MultiSelect
                  label="NMEA Sentences"
                  value={NMEA.map(([bit]) => bit).filter((bit) => mask & Number(bit))}
                  options={NMEA}
                  onChange={(bits) => change({ nmea: String(bits.reduce((sum, bit) => sum + Number(bit), 0)) })}
                  helperText="Nothing selected means all"
                />
              </Row>
              <Row>
                <Text label="Fudge Time 1" value={v.fudge1} onChange={(fudge1) => change({ fudge1 })} helperText="PPS signal offset in seconds" />
                <Text label="Fudge Time 2" value={v.fudge2} onChange={(fudge2) => change({ fudge2 })} helperText="GPS time offset in seconds" />
                <Text label="Stratum" value={v.stratum} onChange={(stratum) => change({ stratum })} helperText="0 to 15" />
                <Text label="Clock ID" value={v.refid} onChange={(refid) => change({ refid })} placeholder="GPS" helperText="1 to 4 characters" />
              </Row>
              <Row>
                <Select label="Minimum Poll Interval" value={v.gpsminpoll} options={POLLS} onChange={(gpsminpoll) => change({ gpsminpoll })} />
                <Select label="Maximum Poll Interval" value={v.gpsmaxpoll} options={POLLS} onChange={(gpsmaxpoll) => change({ gpsmaxpoll })} />
              </Row>
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                <Check label="Prefer this clock" checked={v.prefer} onChange={(prefer) => change({ prefer })} />
                <Check label="Do not use this clock, show it for reference only" checked={v.noselect} onChange={(noselect) => change({ noselect })} />
                <Check label="PPS signal processing" checked={v.flag1} onChange={(flag1) => change({ flag1 })} />
                <Check label="Falling edge PPS signal processing" checked={v.flag2} onChange={(flag2) => change({ flag2 })} />
                <Check label="Kernel PPS clock discipline" checked={v.flag3} onChange={(flag3) => change({ flag3 })} />
                <Check label="Obscure location in timestamp" checked={v.flag4} onChange={(flag4) => change({ flag4 })} />
                <Check label="Log the sub-second fraction of the time stamp" checked={v.subsec} onChange={(subsec) => change({ subsec })} />
                <Check label="Display extended GPS status" checked={v.extstatus} onChange={(extstatus) => change({ extstatus })} />
                <Check label="Process PGRMF only, ignoring other NMEA sentences" checked={v.processpgrmf} onChange={(processpgrmf) => change({ processpgrmf })} />
                <Check label="Check the baud rate before sending init commands" checked={v.autobaudinit} onChange={(autobaudinit) => change({ autobaudinit })} />
                <Check label="Add missing $, * and checksums to init commands" checked={v.autocorrect_initcmd} onChange={(autocorrect_initcmd) => change({ autocorrect_initcmd })} />
              </Box>
              <Text label="GPS Initialization Commands" multiline value={v.initcmd} onChange={(initcmd) => change({ initcmd })} sx={{ '& textarea': { fontFamily: 'monospace' } }} />
            </>
          );
        }}
      </CompanionForm>
      <CompanionForm<PpsSettings> path={MISC_PATHS.pps} title="PPS" intro="A pulse-per-second signal on a serial port as a reference clock.">
        {(v, change) => (
          <>
            <Row>
              <Select label="Serial Port" value={v.port} options={ports(v.ports)} onChange={(port) => change({ port })} />
              <Text label="Fudge Time" value={v.fudge1} onChange={(fudge1) => change({ fudge1 })} helperText="PPS signal offset in seconds" />
              <Text label="Stratum" value={v.stratum} onChange={(stratum) => change({ stratum })} helperText="0 to 15" />
              <Text label="Clock ID" value={v.refid} onChange={(refid) => change({ refid })} placeholder="PPS" helperText="1 to 4 characters" />
            </Row>
            <Row>
              <Select label="Minimum Poll Interval" value={v.ppsminpoll} options={POLLS} onChange={(ppsminpoll) => change({ ppsminpoll })} />
              <Select label="Maximum Poll Interval" value={v.ppsmaxpoll} options={POLLS} onChange={(ppsmaxpoll) => change({ ppsmaxpoll })} />
            </Row>
            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
              <Check label="Do not use this clock, show it for reference only" checked={v.noselect} onChange={(noselect) => change({ noselect })} />
              <Check label="Falling edge PPS signal processing" checked={v.flag2} onChange={(flag2) => change({ flag2 })} />
              <Check label="Kernel PPS clock discipline" checked={v.flag3} onChange={(flag3) => change({ flag3 })} />
              <Check label="Record a timestamp once a second" checked={v.flag4} onChange={(flag4) => change({ flag4 })} />
            </Box>
          </>
        )}
      </CompanionForm>
    </Box>
  );
}
