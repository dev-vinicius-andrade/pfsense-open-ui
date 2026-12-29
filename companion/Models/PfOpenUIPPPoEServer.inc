<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > PPPoE Server. `servers` is the whole list. User passwords and RADIUS secrets are never
 * returned; a missing one keeps what is stored.
 */
class PfOpenUIPPPoEServer extends Model {
    public ObjectField $servers;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->servers = new ObjectField(default: [], many: true, delimiter: null, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const COMPARED = [
        'remoteip', 'localip', 'mode', 'interface', 'n_pppoe_units', 'n_pppoe_maxlogin', 'pppoe_subnet', 'dns1',
        'dns2', 'paporchap', 'radius',
    ];

    public function get_internal(): array {
        $servers = [];
        foreach (config_get_path('pppoes/pppoe', []) as $item) {
            $users = [];
            foreach (array_filter(explode(' ', strval($item['username'] ?? ''))) as $user) {
                $part = explode(':', $user);
                $users[] = ['username' => $part[0], 'ip' => strval($part[2] ?? '')];
            }
            $radius = is_array($item['radius'] ?? null) ? $item['radius'] : [];
            $first = is_array($radius['server'] ?? null) ? $radius['server'] : [];
            $second = is_array($radius['server2'] ?? null) ? $radius['server2'] : [];
            $servers[] = [
                'pppoeid' => intval($item['pppoeid'] ?? 0),
                'enable' => ($item['mode'] ?? '') === 'server',
                'interface' => strval($item['interface'] ?? ''),
                'descr' => strval($item['descr'] ?? ''),
                'localip' => strval($item['localip'] ?? ''),
                'remoteip' => strval($item['remoteip'] ?? ''),
                'pppoe_subnet' => strval($item['pppoe_subnet'] ?? '32'),
                'n_pppoe_units' => strval($item['n_pppoe_units'] ?? '1'),
                'n_pppoe_maxlogin' => strval($item['n_pppoe_maxlogin'] ?? '1'),
                'paporchap' => strval($item['paporchap'] ?? '') ?: 'chap',
                'dns1' => strval($item['dns1'] ?? ''),
                'dns2' => strval($item['dns2'] ?? ''),
                'radius_enable' => isset($first['enable']),
                'radius_server' => strval($first['ip'] ?? ''),
                'radius_port' => strval($first['port'] ?? ''),
                'radius_acctport' => strval($first['acctport'] ?? ''),
                'has_radius_secret' => !empty($first['secret']),
                'radius2_enable' => isset($second['enable']),
                'radius2_server' => strval($second['ip'] ?? ''),
                'radius2_port' => strval($second['port'] ?? ''),
                'radius2_acctport' => strval($second['acctport'] ?? ''),
                'has_radius2_secret' => !empty($second['secret2']),
                'radius_accounting' => isset($radius['accounting']),
                'radius_issue_ips' => isset($radius['radiusissueips']),
                'radius_nasip' => strval($radius['nasip'] ?? ''),
                'radius_acct_update' => strval($radius['acct_update'] ?? ''),
                'users' => $users,
            ];
        }
        return ['servers' => $servers];
    }

    private static function stored(int $pppoeid): array {
        foreach (config_get_path('pppoes/pppoe', []) as $item) {
            if (intval($item['pppoeid'] ?? 0) === $pppoeid) {
                return $item;
            }
        }
        return [];
    }

    /** The RADIUS part of an entry. Every value here ends up in mpd.conf. */
    private static function radius(array $row, array $old): array {
        $radius = [];
        foreach (['' => ['server', 'secret'], '2' => ['server2', 'secret2']] as $n => [$node, $secret_key]) {
            $address = self::text($row, "radius{$n}_server");
            $on = ($row["radius{$n}_enable"] ?? false) === true;
            if ($address === '') {
                if ($on) {
                    self::fail('An enabled RADIUS server needs an address.');
                }
                continue;
            }
            if (!is_ipaddrv4($address)) {
                self::fail('The RADIUS server address must be an IPv4 address.');
            }
            $secret = $row["radius{$n}_secret"] ?? '';
            if (!is_string($secret) or $secret === '') {
                $secret = strval($old['radius'][$node][$secret_key] ?? '');
            }
            if (preg_match('/["\r\n]/', $secret)) {
                self::fail('A RADIUS secret must not contain quotes or line breaks.');
            }
            if ($on and $secret === '') {
                self::fail('An enabled RADIUS server needs a shared secret.');
            }
            $radius[$node] = ['ip' => $address, $secret_key => $secret];
            foreach (['port', 'acctport'] as $port_key) {
                $port = self::text($row, "radius{$n}_$port_key");
                if ($port !== '' and !is_port($port)) {
                    self::fail('Invalid RADIUS port.');
                }
                $radius[$node][$port_key] = $port;
            }
            if ($on) {
                $radius[$node]['enable'] = true;
            }
        }
        if (!$radius) {
            return [];
        }
        $nasip = self::text($row, 'radius_nasip');
        $update = self::text($row, 'radius_acct_update');
        if ($nasip !== '' and !is_ipaddr($nasip)) {
            self::fail('The NAS address must be an IP address.');
        }
        if ($update !== '' and !ctype_digit($update)) {
            self::fail('The accounting update interval is a number of seconds.');
        }
        $radius['nasip'] = $nasip;
        $radius['acct_update'] = $update;
        if (($row['radius_accounting'] ?? false) === true) {
            $radius['accounting'] = true;
        }
        if (($row['radius_issue_ips'] ?? false) === true) {
            $radius['radiusissueips'] = true;
        }
        return $radius;
    }

    /** `name:base64(password)[:ip]` per user, as pfSense stores them. A user without a password keeps theirs. */
    private static function users(array $row, array $old): string {
        $passwords = [];
        foreach (array_filter(explode(' ', strval($old['username'] ?? ''))) as $user) {
            $part = explode(':', $user);
            $passwords[$part[0]] = strval($part[1] ?? '');
        }
        $users = [];
        $seen = [];
        foreach (is_array($row['users'] ?? null) ? $row['users'] : [] as $user) {
            $user = is_array($user) ? $user : [];
            $name = self::text($user, 'username');
            if (!preg_match('/^[a-zA-Z0-9.@_-]+$/D', $name) or isset($seen[$name])) {
                self::fail('User names are unique and hold letters, digits, dots, @, dashes and underscores.');
            }
            $seen[$name] = true;
            $password = $user['password'] ?? '';
            if (is_string($password) and $password !== '') {
                if (str_starts_with(trim($password), '!') or preg_match('/["#\r\n\t]/', $password)) {
                    self::fail('A password must not start with ! or contain quotes, #, tabs or line breaks.');
                }
                $encoded = base64_encode($password);
            } else {
                $encoded = $passwords[$name] ?? '';
            }
            if ($encoded === '') {
                self::fail('Every new user needs a password.');
            }
            $ip = self::text($user, 'ip');
            if ($ip !== '' and !is_ipaddrv4($ip)) {
                self::fail('The address of a user must be an IPv4 address.');
            }
            $users[] = "$name:$encoded" . ($ip !== '' ? ":$ip" : '');
        }
        return implode(' ', $users);
    }

    /** The configuration entry for one sent server. Refuses what the pfSense page refuses. */
    private static function build(array $row, int $pppoeid): array {
        $old = self::stored($pppoeid);
        $enable = ($row['enable'] ?? false) === true;
        $interface = self::text($row, 'interface');
        if (!array_key_exists($interface, get_configured_interface_with_descr())
            or is_pseudo_interface(convert_friendly_interface_to_real_interface_name($interface))) {
            self::fail('Unknown interface for the PPPoE server.');
        }
        $localip = self::text($row, 'localip');
        $remoteip = self::text($row, 'remoteip');
        $subnet = self::text($row, 'pppoe_subnet');
        $units = self::text($row, 'n_pppoe_units');
        $logins = self::text($row, 'n_pppoe_maxlogin');
        $auth = self::text($row, 'paporchap');
        if (!ctype_digit($units) or $units < 1 or $units > 255) {
            self::fail('The number of users is between 1 and 255.');
        }
        if (!ctype_digit($logins) or $logins < 1 or $logins > 255) {
            self::fail('The maximum logins per user are between 1 and 255.');
        }
        if (!ctype_digit($subnet) or $subnet > 32) {
            self::fail('The subnet mask is between 0 and 32.');
        }
        if ($auth !== 'chap' and $auth !== 'pap') {
            self::fail('The authentication type is chap or pap.');
        }
        if (($enable or $localip !== '') and !is_ipaddrv4($localip)) {
            self::fail('A valid server address is needed.');
        }
        if (($enable or $remoteip !== '') and !is_ipaddrv4($remoteip)) {
            self::fail('A valid remote address range is needed.');
        }
        if ($remoteip !== '') {
            $remoteip = gen_subnet($remoteip, $subnet);
        }
        if ($enable and is_inrange_v4($localip, $remoteip, ip_after($remoteip, $units - 1))) {
            self::fail('The server address lies in the remote range.');
        }
        if ($enable and $localip === get_interface_ip($interface)) {
            self::fail('The server address is equal to an interface address.');
        }

        $item = [
            'mode' => $enable ? 'server' : '',
            'interface' => $interface,
            'descr' => self::text($row, 'descr'),
            'localip' => $localip,
            'remoteip' => $remoteip,
            'pppoe_subnet' => $subnet,
            'n_pppoe_units' => $units,
            'n_pppoe_maxlogin' => $logins,
            'paporchap' => $auth,
            'pppoeid' => $pppoeid,
        ];
        foreach (['dns1', 'dns2'] as $key) {
            $dns = self::text($row, $key);
            if ($dns !== '') {
                if (!is_ipaddr($dns)) {
                    self::fail('DNS servers are IP addresses.');
                }
                $item[$key] = $dns;
            }
        }
        $radius = self::radius($row, $old);
        if ($radius) {
            $item['radius'] = $radius;
        }
        $users = self::users($row, $old);
        if ($users !== '') {
            $item['username'] = $users;
        }
        return $item;
    }

    /** Every entry, with an id for the new ones. */
    private function build_all(): array {
        require_once 'interfaces.inc';
        $used = array_map(fn($item) => intval($item['pppoeid'] ?? 0), config_get_path('pppoes/pppoe', []));
        $items = [];
        $sent = [];
        foreach ($this->servers->value as $row) {
            $id = intval(self::text($row, 'pppoeid'));
            if ($id !== 0 and (!in_array($id, $used, true) or in_array($id, $sent, true))) {
                self::fail('Unknown PPPoE server.');
            }
            if ($id === 0) {
                for ($id = 1; in_array($id, $used, true); $id++);
                $used[] = $id;
            }
            $sent[] = $id;
            $items[] = self::build($row, $id);
        }
        return $items;
    }

    public function validate_extra(): void {
        $this->build_all();
    }

    public function _update(): void {
        require_once 'vpn.inc';
        require_once 'filter.inc';
        global $g;

        $before = config_get_path('pppoes/pppoe', []);
        $items = $this->build_all();
        $previous = [];
        foreach ($before as $old) {
            $previous[intval($old['pppoeid'] ?? 0)] = $old;
        }
        config_set_path('pppoes/pppoe', $items);
        pfoui_checked_write(fn () => $this->write_config('PPPoE Server settings saved'));

        foreach (array_diff(array_keys($previous), array_column($items, 'pppoeid')) as $id) {
            if ($id > 0) {
                killbypid("{$g['varrun_path']}/pppoe{$id}-vpn.pid");
                if (is_dir("{$g['varetc_path']}/pppoe{$id}-vpn")) {
                    rmdir_recursive("{$g['varetc_path']}/pppoe{$id}-vpn");
                }
            }
        }
        foreach ($items as $item) {
            $old = $previous[$item['pppoeid']] ?? [];
            $changed = false;
            foreach (self::COMPARED as $key) {
                $changed = ($changed or ($old[$key] ?? null) != ($item[$key] ?? null));
            }
            # A restart drops the sessions, so a change of users only rewrites the secrets.
            if ($changed) {
                vpn_pppoe_configure($item);
            } elseif ($item['mode'] === 'server') {
                vpn_pppoe_updatesecret($item);
            }
        }
        filter_configure();
    }

    /** A trimmed text value of a row, or '' for anything that is not plain text. */
    private static function text(array $row, string $key): string {
        $value = $row[$key] ?? '';
        return (is_string($value) or is_int($value)) ? trim(strval($value)) : '';
    }

    private static function fail(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_INVALID');
    }
}
