<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: System > Setup Wizard. The same settings as setup_wizard.xml, checked and saved in one go. */
class PfOpenUIWizard extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const WAN_TYPES = ['keep', 'static', 'dhcp', 'pppoe', 'pptp'];

    private function value(string $path): string {
        $value = config_get_path($path, '');
        return is_scalar($value) ? (string) $value : '';
    }

    private function pppoe_entry(): array {
        foreach ($this->section('ppps/ppp') as $ppp) {
            if (($ppp['ptpid'] ?? '') == '0') {
                return $ppp;
            }
        }
        return [];
    }

    protected function state(): array {
        require_once 'system.inc';
        $wan = $this->section('interfaces/wan');
        $lan = $this->section('interfaces/lan');
        $address = (string) ($wan['ipaddr'] ?? '');
        $type = in_array($address, ['dhcp', 'pppoe', 'pptp'], true) ? $address : (is_ipaddrv4($address) ? 'static' : 'keep');
        $ppp = $this->pppoe_entry();
        $gateway = '';
        foreach ($this->section('gateways/gateway_item') as $gw) {
            if (($gw['name'] ?? '') === ($wan['gateway'] ?? null)) {
                $gateway = (string) ($gw['gateway'] ?? '');
            }
        }
        $dns = array_values((array) config_get_path('system/dnsserver', []));
        return [
            'hostname' => $this->value('system/hostname'),
            'domain' => $this->value('system/domain'),
            'dns1' => (string) ($dns[0] ?? ''),
            'dns2' => (string) ($dns[1] ?? ''),
            'dnsallowoverride' => config_path_enabled('system', 'dnsallowoverride'),
            'timeserver' => $this->value('system/timeservers'),
            'timezone' => $this->value('system/timezone'),
            'timezones' => array_values(system_get_timezone_list()),
            'has_wan' => (bool) $wan,
            'wan_type' => $type,
            'spoofmac' => (string) ($wan['spoofmac'] ?? ''),
            'mtu' => (string) ($wan['mtu'] ?? ''),
            'mss' => (string) ($wan['mss'] ?? ''),
            'wan_ipaddr' => $type === 'static' ? $address : '',
            'wan_subnet' => (string) ($wan['subnet'] ?? '32'),
            'wan_gateway' => $gateway,
            'dhcphostname' => (string) ($wan['dhcphostname'] ?? ''),
            'ppp_username' => (string) ($ppp['username'] ?? ''),
            'has_ppp_password' => !empty($ppp['password']),
            'pppoe_provider' => (string) ($ppp['provider'] ?? ''),
            'ppp_ondemand' => isset($ppp['ondemand']),
            'ppp_idletimeout' => (string) ($ppp['idletimeout'] ?? ''),
            'pptp_localip' => (string) ($ppp['localip'] ?? ''),
            'pptp_subnet' => (string) ($ppp['subnet'] ?? '32'),
            'pptp_remote' => (string) ($ppp['gateway'] ?? ''),
            'blockpriv' => isset($wan['blockpriv']),
            'blockbogons' => isset($wan['blockbogons']),
            'has_lan' => (bool) $lan,
            'lan_ipaddr' => (string) ($lan['ipaddr'] ?? ''),
            'lan_subnet' => (string) ($lan['subnet'] ?? '24'),
        ];
    }

    protected function save(array $input): void {
        require_once 'system.inc';
        require_once 'auth.inc';
        require_once 'interfaces.inc';

        // Everything is checked before anything is written.
        $hostname = $this->text($input, 'hostname', 63);
        if ($hostname === '' || !is_unqualified_hostname($hostname)) {
            $this->reject('Hostname is invalid.');
        }
        $domain = $this->text($input, 'domain', 253);
        if ($domain === '' || !is_domain($domain)) {
            $this->reject('Domain is invalid.');
        }
        $dns = [];
        foreach (['dns1', 'dns2'] as $key) {
            $dns[] = $server = $this->text($input, $key);
            if ($server !== '' && !is_ipaddr($server)) {
                $this->reject('A DNS server is invalid.');
            }
        }
        $timeserver = $this->text($input, 'timeserver', 1024);
        foreach (explode(' ', $timeserver) as $server) {
            if (!is_domain($server)) {
                $this->reject('NTP time server names are invalid. Separate entries with spaces.');
            }
        }
        $timezone = $this->choice($input, 'timezone', array_values(system_get_timezone_list()));

        $wan = $this->section('interfaces/wan');
        $type = $wan ? $this->choice($input, 'wan_type', self::WAN_TYPES) : 'keep';
        $w = $type === 'keep' ? [] : $this->wan_input($input, $type);

        $lan = $this->section('interfaces/lan');
        $lanip = '';
        $mask = '';
        if ($lan) {
            $lanip = $this->text($input, 'lan_ipaddr');
            if (strtolower($lanip) === 'dhcp') {
                $lanip = 'dhcp';
            } elseif (!is_ipaddrv4($lanip)) {
                $this->reject('Invalid LAN IP address.');
            } else {
                $mask = $this->number($input, 'lan_subnet', 1, 31);
                if ($mask === '') {
                    $this->reject('Invalid subnet mask, choose a mask less than 32.');
                }
                if ((int) $mask < 31 && ($lanip === gen_subnet($lanip, $mask) || $lanip === gen_subnet_max($lanip, $mask))) {
                    $this->reject('The LAN IP address cannot be the network or broadcast address.');
                }
            }
        }

        $password = $input['admin_password'] ?? '';
        if (!is_string($password) || strlen($password) > 512) {
            $this->reject('Invalid admin password.');
        }
        if ($password !== '') {
            $errors = validate_password('admin', $password);
            if ($errors) {
                $this->reject(implode(' ', (array) $errors));
            }
        }

        // General information and time.
        config_set_path('system/hostname', $hostname);
        config_set_path('system/domain', $domain);
        $servers = array_values((array) config_get_path('system/dnsserver', []));
        $servers = array_replace($servers, $dns);
        $servers = array_values(array_filter($servers, fn ($s) => $s !== ''));
        $this->set_or_delete('system/dnsserver', $servers ?: '');
        $this->set_or_delete('system/dnsallowoverride', !empty($input['dnsallowoverride']));
        config_set_path('system/timeservers', $timeserver);
        config_set_path('system/timezone', $timezone);

        if ($type !== 'keep') {
            $this->save_wan($type, $w);
        }
        if ($lan) {
            $this->save_lan($lanip, $mask);
        }
        if ($password !== '') {
            $entry = getUserEntryByUID(0);
            $admin = &$entry['item'];
            local_user_set_password($entry, $password);
            local_user_set($admin);
        }
        pfoui_write_config('Configuration saved on completion of the pfSense setup wizard.');
        reload_all();
        mwexec_bg('/etc/rc.update_bogons.sh now');
    }

    private function wan_input(array $input, string $type): array {
        $w = [
            'spoofmac' => $this->text($input, 'spoofmac', 17),
            'mtu' => $this->number($input, 'mtu', 576, 9000),
            'mss' => $this->number($input, 'mss', 576, 65535),
            'blockpriv' => !empty($input['blockpriv']),
            'blockbogons' => !empty($input['blockbogons']),
        ];
        if ($w['spoofmac'] !== '' && !is_macaddr($w['spoofmac'])) {
            $this->reject('Invalid MAC address.');
        }
        if ($type === 'static') {
            $ip = $this->text($input, 'wan_ipaddr');
            $mask = $this->number($input, 'wan_subnet', 1, 32);
            if (!is_ipaddrv4($ip) || $mask === '' ||
                ((int) $mask < 31 && ($ip === gen_subnet($ip, $mask) || $ip === gen_subnet_max($ip, $mask)))) {
                $this->reject('Invalid WAN IP address.');
            }
            $gateway = $this->text($input, 'wan_gateway');
            if ($gateway !== '' && !is_ipaddrv4($gateway)) {
                $this->reject('Invalid upstream gateway.');
            }
            return $w + ['ipaddr' => $ip, 'subnet' => $mask, 'gateway' => $gateway];
        }
        if ($type === 'dhcp') {
            $name = $this->text($input, 'dhcphostname', 253);
            if ($name !== '' && !is_hostname($name)) {
                $this->reject('Invalid DHCP hostname.');
            }
            return $w + ['dhcphostname' => $name];
        }
        $old = $this->pppoe_entry();
        $password = $input['ppp_password'] ?? '';
        if (!is_string($password) || strlen($password) > 512) {
            $this->reject('Invalid password.');
        }
        $stored = $password !== '' ? base64_encode($password) : (string) ($old['password'] ?? '');
        $username = $this->text($input, 'ppp_username');
        if ($username === '' || $stored === '') {
            $this->reject('Enter the username and password.');
        }
        $w['ppp'] = ['username' => $username, 'password' => $stored];
        if (!empty($input['ppp_ondemand'])) {
            $w['ppp']['ondemand'] = true;
        }
        $timeout = $this->number($input, 'ppp_idletimeout', 0, 2147483);
        if ($timeout !== '') {
            $w['ppp']['idletimeout'] = $timeout;
        }
        if ($type === 'pppoe') {
            $provider = $this->text($input, 'pppoe_provider');
            if ($provider !== '') {
                $w['ppp']['provider'] = $provider;
            }
            return $w;
        }
        foreach (['localip' => 'pptp_localip', 'gateway' => 'pptp_remote'] as $key => $field) {
            $ip = $this->text($input, $field);
            if ($ip !== '' && !is_ipaddr($ip)) {
                $this->reject('Invalid PPTP address.');
            }
            $w['ppp'][$key] = $ip;
        }
        $w['ppp']['subnet'] = $this->number($input, 'pptp_subnet', 1, 32) ?: '32';
        return $w;
    }

    private function save_wan(string $type, array $w): void {
        // Leaving or re-creating a PPPoE or PPTP link: give WAN its real port back first.
        $port = (string) config_get_path('interfaces/wan/if');
        $ppps = $this->section('ppps/ppp');
        foreach ($ppps as $key => $ppp) {
            if (($ppp['ptpid'] ?? '') == '0' && preg_match('/^(pppoe|pptp)/', $port)) {
                $old = explode(',', (string) ($ppp['ports'] ?? ''));
                if (!empty($old[0])) {
                    config_set_path('interfaces/wan/if', $old[0]);
                }
                if ($type === 'pppoe' || $type === 'pptp') {
                    unset($ppps[$key]);
                }
            }
        }
        if ($type === 'pppoe' || $type === 'pptp') {
            $ppps[] = ['ptpid' => '0', 'type' => $type, 'if' => "{$type}0",
                'ports' => config_get_path('interfaces/wan/if')] + $w['ppp'];
            config_set_path('ppps/ppp', array_values($ppps));
            config_set_path('interfaces/wan/if', "{$type}0");
        }

        foreach (['spoofmac', 'mtu', 'mss', 'blockpriv', 'blockbogons'] as $key) {
            $this->set_or_delete("interfaces/wan/{$key}", $w[$key]);
        }
        $this->set_or_delete('interfaces/wan/dhcphostname', $w['dhcphostname'] ?? '');
        config_set_path('interfaces/wan/ipaddr', $type === 'static' ? $w['ipaddr'] : $type);
        $this->set_or_delete('interfaces/wan/subnet', $w['subnet'] ?? '');
        if ($type !== 'static') {
            config_del_path('interfaces/wan/gateway');
            return;
        }
        if ($w['gateway'] === '') {
            return;
        }
        $current = config_get_path('interfaces/wan/gateway');
        $items = $this->section('gateways/gateway_item');
        $default = false;
        $found = false;
        foreach ($items as $key => $gw) {
            if (($gw['interface'] ?? '') !== 'wan') {
                continue;
            }
            $default = $default || isset($gw['defaultgw']);
            if (!$found && (($gw['name'] ?? '') === ($current ?: 'WANGW') || ($gw['gateway'] ?? '') === $w['gateway'])) {
                $found = true;
                $items[$key]['gateway'] = $w['gateway'];
                config_set_path('interfaces/wan/gateway', $gw['name']);
            }
        }
        if (!$found) {
            $items[] = ['interface' => 'wan', 'gateway' => $w['gateway'], 'name' => 'WANGW', 'weight' => 1,
                'descr' => 'WAN Gateway', 'defaultgw' => !$default];
            config_set_path('interfaces/wan/gateway', 'WANGW');
        }
        config_set_path('gateways/gateway_item', array_values($items));
    }

    /** Sets the LAN address and, when the DHCP range no longer fits the subnet, moves the range into it. */
    private function save_lan(string $ip, string $mask): void {
        config_set_path('interfaces/lan/ipaddr', $ip);
        $this->set_or_delete('interfaces/lan/subnet', $mask);
        if ($ip === 'dhcp' || config_get_path('dhcpd/lan') === null) {
            return;
        }
        $subnet = "{$ip}/{$mask}";
        $from = (string) config_get_path('dhcpd/lan/range/from');
        $to = (string) config_get_path('dhcpd/lan/range/to');
        if (is_ipaddrv4($from) && is_ipaddrv4($to) && ip_in_subnet($from, $subnet) && ip_in_subnet($to, $subnet)) {
            return;
        }
        $low = gen_subnet($ip, $mask);
        $high = gen_subnet_max($ip, $mask);
        $before = ip_range_size_v4($low, $ip);
        $after = ip_range_size_v4($ip, $high);
        if ($after >= $before) {
            [$from, $to] = $after > 30 ? [ip_after($ip, 9), ip_before($high, 10)] : [ip_after($ip), ip_before($high)];
        } else {
            [$from, $to] = $before > 30 ? [ip_after($low, 10), ip_before($ip, 9)] : [ip_after($low), ip_before($ip)];
        }
        config_set_path('dhcpd/lan/range/from', $from);
        config_set_path('dhcpd/lan/range/to', $to);
    }
}
