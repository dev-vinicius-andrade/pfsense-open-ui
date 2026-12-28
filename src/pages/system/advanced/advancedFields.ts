/** The settings of the System > Advanced pages that go through `companion/`; names are those of the endpoint. */
import { always, inSection, many, num, pick, secret, sw, text, whenOn, type Field, type Option } from './fields';

export const ADMIN_FIELDS: Field[] = [
  ...inSection('Web GUI', [
    num('max_procs', 'Maximum processes', { help: 'Blank for the default of 2.' }),
    sw('disablehttpredirect', 'Disable the HTTP to HTTPS redirect'),
    sw('disablehsts', 'Disable HTTP Strict Transport Security'),
    sw('ocsp_staple', 'Force OCSP stapling', {
      risk: whenOn('Browsers refuse the web GUI if the certificate has no valid OCSP response.'),
    }),
    sw('loginautocomplete', 'Allow login autocomplete'),
    sw('quietlogin', 'Hide the login messages'),
    sw('roaming', 'Keep sessions when the client address changes'),
    sw('pagenamefirst', 'Page name first in the browser tab'),
  ]),
  ...inSection('Access protection', [
    sw('noantilockout', 'Disable the anti-lockout rule', {
      risk: whenOn('Without the anti-lockout rule, only your firewall rules keep the web GUI and SSH reachable from the LAN.'),
    }),
    sw('nodnsrebindcheck', 'Disable DNS rebinding checks'),
    text('althostnames', 'Alternate host names', {
      help: 'Space separated names the web GUI may be opened with.',
      risk: always('If you open this page by a name that is no longer listed, the web GUI refuses it.'),
    }),
    sw('nohttpreferercheck', 'Disable the HTTP referer check'),
  ]),
  ...inSection('Login protection', [
    num('sshguard_threshold', 'Threshold', { help: 'Attack score that blocks an address (default 30).' }),
    num('sshguard_blocktime', 'Block time (seconds)', { help: 'Default 120.' }),
    num('sshguard_detection_time', 'Detection time (seconds)', { help: 'Default 1800.' }),
    text('sshguard_whitelist', 'Pass list', {
      help: 'Space separated networks that are never blocked, e.g. 192.168.1.10/32.',
      risk: always('An address removed from the pass list can be blocked after failed sign-ins.'),
    }),
  ]),
  ...inSection('Serial console', [
    sw('enableserial', 'Serial terminal'),
    pick('serialspeed', 'Speed', ['115200', '57600', '38400', '19200', '14400', '9600'].map((v): Option => [v, `${v} bps`])),
    pick('primaryconsole', 'Primary console', [['serial', 'Serial console'], ['video', 'Video console']]),
  ]),
];

const TIMEOUTS: [name: string, label: string][] = [
  ['tcpfirsttimeout', 'TCP first'], ['tcpopeningtimeout', 'TCP opening'], ['tcpestablishedtimeout', 'TCP established'],
  ['tcpclosingtimeout', 'TCP closing'], ['tcpfinwaittimeout', 'TCP FIN wait'], ['tcpclosedtimeout', 'TCP closed'],
  ['tcptsdifftimeout', 'TCP tsdiff'], ['sctpfirsttimeout', 'SCTP first'], ['sctpopeningtimeout', 'SCTP opening'],
  ['sctpestablishedtimeout', 'SCTP established'], ['sctpclosingtimeout', 'SCTP closing'],
  ['sctpclosedtimeout', 'SCTP closed'], ['udpfirsttimeout', 'UDP first'], ['udpsingletimeout', 'UDP single'],
  ['udpmultipletimeout', 'UDP multiple'], ['icmpfirsttimeout', 'ICMP first'], ['icmperrortimeout', 'ICMP error'],
  ['otherfirsttimeout', 'Other first'], ['othersingletimeout', 'Other single'], ['othermultipletimeout', 'Other multiple'],
];

export const firewallFields = (interfaces: Option[]): Field[] => [
  ...inSection('Packet processing', [
    sw('scrubnodf', 'Clear invalid DF bits'),
    sw('scrubrnid', 'Random IP id'),
    sw('disablescrub', 'Disable packet scrubbing'),
    pick('optimization', 'Optimization', [['normal', 'Normal'], ['high-latency', 'High latency'], ['aggressive', 'Aggressive'], ['conservative', 'Conservative']]),
    pick('statepolicy', 'State policy', [['', 'Default'], ['floating', 'Floating states'], ['if-bound', 'Interface bound states']], {
      risk: (next) => (next === 'if-bound' ? 'Interface bound states can drop connections that take another path, such as VPN or multi-WAN traffic.' : undefined),
    }),
    sw('disable_auto_floating_states', 'Do not set floating states for IPsec and similar automatically'),
    sw('disablefilter', 'Disable all packet filtering', {
      risk: whenOn('The firewall stops filtering and NAT: every network behind it is exposed and clients lose Internet access.'),
    }),
  ]),
  ...inSection('Limits', [
    num('adaptivestart', 'Adaptive timeouts start'),
    num('adaptiveend', 'Adaptive timeouts end'),
    num('maximumstates', 'Maximum states', { risk: always('A state limit that is too low refuses new connections, the web GUI included.') }),
    num('maximumtableentries', 'Maximum table entries', { risk: always('Too few table entries make the ruleset fail to load.') }),
    num('maximumfrags', 'Maximum fragment entries'),
  ]),
  ...inSection('Rules', [
    sw('bypassstaticroutes', 'Bypass rules for traffic on the same interface (static routes)'),
    sw('disablevpnrules', 'Disable automatic VPN rules', { risk: whenOn('VPN tunnels need their own rules from now on; remote access over them may stop.') }),
    sw('disablereplyto', 'Disable reply-to on WAN rules', { risk: whenOn('With more than one WAN, replies can leave the wrong way.') }),
    sw('disablenegate', 'Disable negate rules'),
    sw('no_apipa_block', 'Allow APIPA addresses (169.254.0.0/16)'),
    sw('allow_nat64_prefix_override', 'Allow NAT64 prefix override'),
    num('aliasesresolveinterval', 'Alias hostname resolve interval (seconds)', { help: 'Blank for 300.' }),
    sw('checkaliasesurlcert', 'Verify certificates of URL aliases'),
    pick('bogonsinterval', 'Bogon list updates', [['', 'Monthly (default)'], ['monthly', 'Monthly'], ['weekly', 'Weekly'], ['daily', 'Daily']]),
  ]),
  ...inSection('Network address translation', [
    pick('natreflection', 'NAT reflection for port forwards', [['disable', 'Disabled'], ['proxy', 'NAT + proxy'], ['purenat', 'Pure NAT']]),
    num('reflectiontimeout', 'Reflection timeout (seconds)'),
    sw('enablebinatreflection', 'NAT reflection for 1:1 NAT'),
    sw('enablenatreflectionhelper', 'Automatic outbound NAT for reflection'),
    many('tftpinterface', 'TFTP proxy interfaces', interfaces),
  ]),
  ...inSection('VPN packet processing', [
    sw('vpn_scrubnodf', 'Clear invalid DF bits on VPN traffic'),
    sw('vpn_fragment_reassemble', 'Reassemble fragments on VPN traffic'),
    sw('maxmss_enable', 'Clamp the maximum MSS of VPN traffic'),
    num('maxmss', 'Maximum MSS', { when: (v) => v.maxmss_enable === true, help: '576 to 65535; 1400 is usual.' }),
  ]),
  ...inSection('State timeouts (seconds, blank for the default)', TIMEOUTS.map(([name, label]) => num(name, label))),
];

export const NETWORK_FIELDS: Field[] = [
  ...inSection('DHCP', [
    pick('dhcpbackend', 'DHCP server backend', [['kea', 'Kea DHCP'], ['isc', 'ISC DHCP (deprecated)']], {
      risk: always('The DHCP service restarts with another backend; clients may not get addresses if a feature is missing in it.'),
    }),
    sw('ignoreiscwarning', 'Hide the ISC DHCP deprecation warning'),
    sw('radvddebug', 'Router advertisement debug logging'),
    sw('dhcp6debug', 'DHCPv6 client debug logging'),
    sw('dhcp6norelease', 'Do not release DHCPv6 leases on exit'),
    text('global-v6duid', 'DHCPv6 DUID', { help: 'Blank to use the generated one. Hex pairs separated by colons.' }),
  ]),
  ...inSection('IPv6', [
    sw('ipv6allow', 'Allow IPv6', {
      risk: (next) => (next === false ? 'All IPv6 traffic is blocked. If you reach the firewall over IPv6 you lose access.' : undefined),
    }),
    sw('ipv6nat_enable', 'Tunnel IPv6 over IPv4 (protocol 41)'),
    text('ipv6nat_ipaddr', 'Tunnel destination IPv4 address', { when: (v) => v.ipv6nat_enable === true }),
    sw('prefer_ipv4', 'Prefer IPv4 over IPv6'),
    sw('ipv6dontcreatelocaldns', 'Do not create local DNS entries for IPv6'),
  ]),
  ...inSection('Network interfaces', [
    sw('hnaltqenable', 'ALTQ on Hyper-V hn(4) interfaces'),
    sw('disablechecksumoffloading', 'Disable hardware checksum offload', { help: 'Needs a reboot.' }),
    sw('disablesegmentationoffloading', 'Disable hardware TCP segmentation offload', { help: 'Needs a reboot.' }),
    sw('disablelargereceiveoffloading', 'Disable hardware large receive offload', { help: 'Needs a reboot.' }),
    sw('sharednet', 'Suppress ARP messages for interfaces on the same network'),
    sw('ip_change_kill_states', 'Reset all states when a WAN address changes'),
    sw('use_if_pppoe', 'Use the if_pppoe driver', {
      help: 'Needs a reboot.',
      risk: always('PPPoE interfaces are brought down at once. If you reach the firewall through one, you are locked out until it restarts.'),
    }),
  ]),
];

const POWER: Option[] = [['hadp', 'Hiadaptive'], ['adp', 'Adaptive'], ['min', 'Minimum'], ['max', 'Maximum']];
const BACKUP_HELP = 'Hours between copies, 1 to 24; blank to not copy.';

export const MISC_FIELDS: Field[] = [
  ...inSection('Proxy', [
    text('proxyurl', 'Proxy host'), num('proxyport', 'Proxy port'), text('proxyuser', 'Proxy user'),
    secret('proxypass', 'Proxy password'),
  ]),
  ...inSection('Load balancing', [
    sw('lb_use_sticky', 'Sticky connections'),
    num('srctrack', 'Source tracking timeout (seconds)', { when: (v) => v.lb_use_sticky === true }),
  ]),
  ...inSection('Power and hardware', [
    sw('hwpstate', 'Speed Shift', { help: 'Only on processors that support it.' }),
    pick('hwpstate_control_level', 'Speed Shift control level', [['', '-'], ['0', 'Core'], ['1', 'Package']]),
    num('hwpstate_epp', 'Energy/performance preference (0-100)'),
    sw('powerd_enable', 'PowerD'),
    pick('powerd_ac_mode', 'AC power', POWER), pick('powerd_battery_mode', 'Battery power', POWER),
    pick('powerd_normal_mode', 'Unknown power', POWER),
    pick('crypto_hardware', 'Cryptographic hardware', [['', 'None'], ['aesni', 'AES-NI'], ['cryptodev', 'BSD crypto device'], ['aesni_cryptodev', 'AES-NI and BSD crypto device']]),
    pick('thermal_hardware', 'Thermal sensors', [['', 'None / ACPI'], ['coretemp', 'Intel Core'], ['amdtemp', 'AMD']]),
    num('harddiskstandby', 'Hard disk standby (minutes)', { help: 'Blank to keep it always on.' }),
  ]),
  ...inSection('Security mitigations', [
    sw('pti_disabled', 'Disable kernel page table isolation', { help: 'Applies after a reboot.' }),
    pick('mds_disable', 'MDS mitigation', [['', 'Default'], ['0', 'Disabled'], ['1', 'VERW instruction'], ['2', 'Software sequence'], ['3', 'Automatic']]),
  ]),
  ...inSection('Schedules and gateway monitoring', [
    sw('schedule_states', 'Keep connections when a schedule expires'),
    pick('remove_failover_states_default', 'State killing on gateway recovery', [['', 'Keep states of the firewall itself'], ['all', 'All lower-priority gateways'], ['policy', 'Policy routing states only'], ['addrfamily', 'Same address family only']]),
    sw('keep_failover_states', 'Keep policy routing states on recovery'),
    pick('gw_down_kill_states', 'State killing on gateway failure', [['', 'Default'], ['none', 'Keep states'], ['down', 'Kill states of gateways that are down'], ['all', 'Flush all states']], {
      risk: (next) => (next === 'all' ? 'Every connection, yours included, is cut whenever a gateway goes down.' : undefined),
    }),
    sw('skip_rules_gw_down', 'Skip rules when their gateway is down'),
    sw('dpinger_dont_add_static_routes', 'No static routes for gateway monitoring'),
  ]),
  ...inSection('RAM disks', [
    sw('use_mfs_tmpvar', 'Keep /tmp and /var in RAM', {
      help: 'Applies after a reboot.',
      risk: always('After the reboot, /var lives in memory: logs and leases not copied are lost, and too small a disk breaks services.'),
    }),
    num('use_mfs_tmp_size', '/tmp size (MiB)', { help: 'At least 40.' }),
    num('use_mfs_var_size', '/var size (MiB)', { help: 'At least 60.' }),
    num('rrdbackup', 'Copy graph data every', { help: BACKUP_HELP }),
    num('dhcpbackup', 'Copy DHCP leases every', { help: BACKUP_HELP }),
    num('logsbackup', 'Copy logs every', { help: BACKUP_HELP }),
    num('captiveportalbackup', 'Copy captive portal data every', { help: BACKUP_HELP }),
  ]),
  ...inSection('Other', [
    num('php_memory_limit', 'PHP memory limit (MiB)', { risk: always('Too little PHP memory can break the web GUI.') }),
    sw('do_not_send_uniqueid', 'Do not send the Netgate Device ID'),
  ]),
];
