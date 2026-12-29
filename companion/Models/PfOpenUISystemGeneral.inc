<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once 'RESTAPI/autoloader.inc';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/**
 * pfsense-open-ui: the parts of System > General Setup the REST API has no field for, saved like system.php does.
 * PATCH `input` may hold any of: dns ([{server, host, gateway}]), dnsallowoverride, dnslocalhost, timeservers,
 * webgui (object). What is not sent stays.
 */
class PfOpenUISystemGeneral extends Model {
    use PfOpenUIJsonTrait;

    private const FLAGS = [
        'interfacessort', 'dashboardavailablewidgetspanel', 'systemlogsfilterpanel', 'systemlogsmanagelogpanel',
        'statusmonitoringsettingspanel', 'requirestatefilter', 'requirefirewallinterface', 'webguileftcolumnhyper',
        'disablealiaspopupdetail', 'roworderdragging', 'loginshowhost',
    ];
    private const LOGIN_COLORS = [
        '1e3f75;', '003300', '770101', '4b1263', '424142', '333333', '000000', '633215', 'bf7703', '008000', '007faa',
        'dc2a2a', '9b59b6',
    ];

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private static function load_pfsense(): void {
        require_once 'functions.inc';
        require_once 'filter.inc';
        require_once 'shaper.inc';
        require_once 'system.inc';
        require_once 'services.inc';
        require_once 'gwlb.inc';
        require_once 'pfsense-utils.inc';
    }

    protected function state(): array {
        self::load_pfsense();

        $dns = [];
        foreach (array_values(config_get_path('system/dnsserver', []) ?: []) as $i => $server) {
            $n = $i + 1;
            $gateway = (string) config_get_path("system/dns{$n}gw", '');
            $dns[] = [
                'server' => (string) $server,
                'host' => (string) config_get_path("system/dns{$n}host", ''),
                'gateway' => $gateway === 'none' ? '' : $gateway,
            ];
        }

        $webgui = [
            'language' => (string) config_get_path('system/language', g_get('language')),
            'webguicss' => (string) config_get_path('system/webgui/webguicss', 'pfSense.css'),
            'webguifixedmenu' => (string) config_get_path('system/webgui/webguifixedmenu', ''),
            'webguihostnamemenu' => (string) config_get_path('system/webgui/webguihostnamemenu', ''),
            'dashboardcolumns' => (string) config_get_path('system/webgui/dashboardcolumns', 2),
            'logincss' => (string) config_get_path('system/webgui/logincss', self::LOGIN_COLORS[0]),
            'login_message' => (string) base64_decode(config_get_path('system/login_message', '')),
        ];
        foreach (self::FLAGS as $flag) {
            $webgui[$flag] = config_path_enabled('system/webgui', $flag);
        }

        $gateways = [];
        foreach (get_gateways() as $name => $gateway) {
            $gateways[] = ['value' => (string) $name, 'family' => (string) $gateway['ipprotocol']];
        }

        return [
            'dns' => $dns,
            'dnsallowoverride' => config_path_enabled('system', 'dnsallowoverride'),
            'dnslocalhost' => (string) config_get_path('system/dnslocalhost', ''),
            'timeservers' => (string) (config_get_path('system/timeservers') ?: 'pool.ntp.org'),
            'webgui' => $webgui,
            'gateways' => $gateways,
            'languages' => get_locale_list(),
            'themes' => get_css_files(),
        ];
    }

    private function check_dns(mixed $rows): array {
        if (!is_array($rows) || count($rows) > 16) {
            $this->reject('dns must be a list.');
        }
        $networks = explode(' ', filter_get_direct_networks_list());
        $clean = [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                $this->reject('Invalid DNS server.');
            }
            $server = $this->text($row, 'server', 64);
            if ($server === '') {
                continue;
            }
            if (!is_ipaddr($server)) {
                $this->reject("A valid IP address must be specified for DNS server {$server}.");
            }
            $host = $this->text($row, 'host', 253);
            if ($host !== '' && !is_hostname($host)) {
                $this->reject("The hostname provided for DNS server \"{$server}\" is not valid.");
            }
            $gateway = $this->text($row, 'gateway', 64);
            if ($gateway === 'none') {
                $gateway = '';
            }
            if ($gateway !== '') {
                if (!array_key_exists($gateway, get_gateways()) || validate_address_family($server, $gateway) === false) {
                    $this->reject("The gateway \"{$gateway}\" cannot be used for DNS server \"{$server}\".");
                }
                foreach ($networks as $network) {
                    if (ip_in_subnet($server, $network)) {
                        $this->reject("A gateway cannot be specified for {$server}: it is in the connected subnet {$network}.");
                    }
                }
            }
            if (in_array($server, array_column($clean, 'server'), true)) {
                $this->reject('Each DNS server must have a unique IP address.');
            }
            $clean[] = ['server' => $server, 'host' => $host, 'gateway' => $gateway];
        }
        return $clean;
    }

    private function save_dns(array $rows): void {
        // Host routes of the old servers that went through a chosen gateway.
        foreach (array_values(config_get_path('system/dnsserver', []) ?: []) as $i => $server) {
            $n = $i + 1;
            $gateway = config_get_path("system/dns{$n}gw");
            if (!empty($gateway) && $gateway !== 'none' && !empty($server)) {
                $address = lookup_gateway_ip_by_name($gateway);
                $family = is_ipaddrv6($address) ? '-inet6 ' : '';
                mwexec("/sbin/route -q delete -host {$family}" . escapeshellarg($server) . ' ' . escapeshellarg($address));
            }
        }
        for ($n = 1; config_get_path("system/dns{$n}gw") !== null || config_get_path("system/dns{$n}host") !== null; $n++) {
            config_del_path("system/dns{$n}gw");
            config_del_path("system/dns{$n}host");
        }
        config_del_path('system/dnsserver');
        foreach ($rows as $i => $row) {
            $n = $i + 1;
            config_set_path('system/dnsserver/', $row['server']);
            config_set_path("system/dns{$n}gw", $row['gateway'] === '' ? 'none' : $row['gateway']);
            if ($row['host'] !== '') {
                config_set_path("system/dns{$n}host", $row['host']);
            }
        }
    }

    private function check_webgui(array $input): array {
        $clean = [];
        foreach ($input as $key => $value) {
            if (in_array($key, self::FLAGS, true)) {
                $clean[$key] = !empty($value);
                continue;
            }
            $clean[$key] = match ($key) {
                'language' => $this->choice($input, $key, array_keys(get_locale_list())),
                'webguicss' => $this->choice($input, $key, array_keys(get_css_files())),
                'webguifixedmenu' => $this->choice($input, $key, ['', 'fixed']),
                'webguihostnamemenu' => $this->choice($input, $key, ['', 'hostonly', 'fqdn']),
                'dashboardcolumns' => $this->choice($input, $key, ['1', '2', '3', '4', '5', '6']),
                'logincss' => $this->choice($input, $key, self::LOGIN_COLORS),
                'login_message' => is_string($value) && strlen($value) <= 4096
                    ? strip_tags($value)
                    : $this->reject('The login message is too long.'),
                default => $this->reject('Unknown setting.'),
            };
        }
        return $clean;
    }

    protected function save(array $input): void {
        self::load_pfsense();

        $dns = array_key_exists('dns', $input) ? $this->check_dns($input['dns']) : null;
        $localhost = array_key_exists('dnslocalhost', $input)
            ? $this->choice($input, 'dnslocalhost', ['', 'local', 'remote'])
            : null;
        $timeservers = null;
        if (array_key_exists('timeservers', $input)) {
            $timeservers = trim(preg_replace('/\s+/', ' ', $this->text($input, 'timeservers', 1024)));
            foreach (explode(' ', $timeservers) as $server) {
                if (!is_domain($server) && !is_ipaddr($server)) {
                    $this->reject('Time servers must be domain names, IPv4 addresses or IPv6 addresses.');
                }
            }
        }
        $webgui = is_array($input['webgui'] ?? null) ? $this->check_webgui($input['webgui']) : [];
        $override = config_path_enabled('system', 'dnsallowoverride');

        if ($dns !== null) {
            $this->save_dns($dns);
        }
        if (array_key_exists('dnsallowoverride', $input)) {
            config_set_path('system/dnsallowoverride', !empty($input['dnsallowoverride']));
        }
        if ($localhost !== null) {
            $this->set_or_delete('system/dnslocalhost', $localhost);
        }
        if ($timeservers !== null) {
            config_set_path('system/timeservers', strtolower($timeservers));
        }
        foreach ($webgui as $key => $value) {
            if (in_array($key, self::FLAGS, true)) {
                config_set_path("system/webgui/{$key}", $value);
            } elseif ($key === 'language') {
                if ($value !== config_get_path('system/language')) {
                    config_set_path('system/language', $value);
                    set_language();
                }
            } elseif ($key === 'login_message') {
                $this->set_or_delete('system/login_message', $value === '' ? '' : base64_encode($value));
            } else {
                $this->set_or_delete("system/webgui/{$key}", $value);
            }
        }
        pfoui_write_config('System: General Setup saved through pfsense-open-ui');

        if ($dns === null && $localhost === null && $timeservers === null && !array_key_exists('dnsallowoverride', $input)) {
            return;
        }
        system_hosts_generate();
        system_resolvconf_generate();
        if (config_path_enabled('dnsmasq')) {
            services_dnsmasq_configure();
        } elseif (config_path_enabled('unbound')) {
            services_unbound_configure();
        }
        system_ntp_configure();
        if ($override !== config_path_enabled('system', 'dnsallowoverride')) {
            send_event('service reload dns');
        }
        filter_configure();
    }
}
