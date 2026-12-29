<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

/**
 * pfsense-open-ui: Services > Captive Portal. Zones, their configuration, MACs, allowed addresses, vouchers, high
 * availability and files. Secrets (voucher private key, RADIUS MAC secret, sync password) are never answered.
 */
class PfOpenUICaptivePortal extends Model {
    use PfOpenUIJsonTrait;

    /** What the last action hands back: a downloaded page or a voucher list. */
    private ?array $result = null;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        # Uploaded pages and files travel in the input
        $this->input = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            maximum_length: 6291456,
        );
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const TEXT = ['maxprocperip', 'idletimeout', 'timeout', 'trafficquota', 'freelogins_count',
        'freelogins_resettimeout', 'preauthurl', 'redirurl', 'blockedmacsurl', 'bwdefaultdn', 'bwdefaultup',
        'radiusnasid', 'radmac_format', 'radacct_server', 'reauthenticateacct', 'httpsname', 'certref', 'auth_method'];

    private const FLAGS = ['freelogins_updatetimeouts', 'logoutwin_enable', 'preservedb', 'nomacfilter',
        'passthrumacadd', 'peruserbw', 'customhtml', 'customlogo', 'custombg', 'reauthenticate', 'localauth_priv',
        'radmac_fallback', 'radiussession_timeout', 'radiustraffic_quota', 'radiusperuserbw', 'radacct_enable',
        'reverseacct', 'includeidletime', 'httpslogin', 'nohttpsforwards'];

    private const PAGES = ['html' => 'htmltext', 'err' => 'errtext', 'logout' => 'logouttext'];

    private const CHARSET = '2345678abcdefhijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';

    private function load(): void {
        foreach (['util.inc', 'interfaces.inc', 'auth.inc', 'certs.inc', 'filter.inc', 'shaper.inc', 'xmlparse.inc',
            'xmlrpc_client.inc', 'captiveportal.inc', 'voucher.inc'] as $file) {
            require_once $file;
        }
    }

    private static function on(array $entry, string $key): bool {
        return isset($entry[$key]) && $entry[$key] !== false;
    }

    private function rows(string $path): array {
        return array_values(array_filter($this->section($path), 'is_array'));
    }

    private function auth_servers(): array {
        $servers = [];
        foreach (auth_get_authserver_list() as $auth) {
            if ($auth['type'] !== 'radius' || !empty($auth['radius_auth_port'])) {
                $servers[] = ['value' => $auth['type'] . ' - ' . $auth['name'], 'label' => $auth['name'],
                    'type' => $auth['type']];
            }
        }
        return $servers;
    }

    private function accounting_servers(): array {
        $servers = [];
        foreach (auth_get_authserver_list() as $auth) {
            if ($auth['type'] === 'radius' && !empty($auth['radius_acct_port'])) {
                $servers[] = (string) $auth['name'];
            }
        }
        return $servers;
    }

    private function certificates(): array {
        $certificates = [];
        foreach (cert_build_list('cert', 'HTTPS') as $refid => $name) {
            $certificates[] = ['value' => (string) $refid, 'label' => (string) $name];
        }
        return $certificates;
    }

    private function settings(array $cp): array {
        $settings = ['descr' => (string) ($cp['descr'] ?? ''), 'enable' => self::on($cp, 'enable')];
        foreach (self::TEXT as $key) {
            $settings[$key] = (string) ($cp[$key] ?? '');
        }
        foreach (self::FLAGS as $key) {
            $settings[$key] = self::on($cp, $key);
        }
        if (!array_key_exists('noconcurrentlogins', $cp)) {
            $settings['noconcurrentlogins'] = 'multiple';
        } else {
            $value = $cp['noconcurrentlogins'];
            $settings['noconcurrentlogins'] = in_array($value, ['last', 'first'], true) ? $value : 'disabled';
        }
        foreach (['cinterface' => 'interface', 'auth_server' => 'auth_server', 'auth_server2' => 'auth_server2'] as $name => $key) {
            $settings[$name] = array_values(array_filter(explode(',', (string) ($cp[$key] ?? ''))));
        }
        $settings['termsconditions'] = (string) base64_decode((string) ($cp['termsconditions'] ?? ''));
        return $settings;
    }

    private function zone_state(string $zone, array $cp): array {
        $macs = [];
        foreach ($this->rows("captiveportal/{$zone}/passthrumac") as $row) {
            $macs[] = ['mac' => (string) ($row['mac'] ?? ''), 'action' => (string) ($row['action'] ?? 'pass'),
                'username' => (string) ($row['username'] ?? ''), 'bw_up' => (string) ($row['bw_up'] ?? ''),
                'bw_down' => (string) ($row['bw_down'] ?? ''), 'descr' => (string) ($row['descr'] ?? '')];
        }
        $ips = [];
        foreach ($this->rows("captiveportal/{$zone}/allowedip") as $row) {
            $ips[] = ['ip' => (string) ($row['ip'] ?? ''), 'sn' => (string) ($row['sn'] ?? '32'),
                'dir' => (string) ($row['dir'] ?? 'both'), 'bw_up' => (string) ($row['bw_up'] ?? ''),
                'bw_down' => (string) ($row['bw_down'] ?? ''), 'descr' => (string) ($row['descr'] ?? '')];
        }
        $hostnames = [];
        foreach ($this->rows("captiveportal/{$zone}/allowedhostname") as $row) {
            $name = (string) ($row['hostname'] ?? '');
            $hostnames[] = ['hostname' => $name === '' ? '' : (string) (idn_to_utf8($name) ?: $name),
                'dir' => (string) ($row['dir'] ?? 'both'), 'bw_up' => (string) ($row['bw_up'] ?? ''),
                'bw_down' => (string) ($row['bw_down'] ?? ''), 'descr' => (string) ($row['descr'] ?? '')];
        }
        $files = [];
        foreach ($this->rows("captiveportal/{$zone}/element") as $row) {
            $files[] = ['name' => (string) ($row['name'] ?? ''), 'size' => (int) ($row['size'] ?? 0),
                'image' => isset($row['nocontent'])];
        }
        $voucher = $this->section("voucher/{$zone}");
        $rolls = [];
        foreach ($this->rows("voucher/{$zone}/roll") as $roll) {
            $rolls[] = ['number' => (string) ($roll['number'] ?? ''), 'count' => (string) ($roll['count'] ?? ''),
                'minutes' => (string) ($roll['minutes'] ?? ''), 'descr' => (string) ($roll['descr'] ?? '')];
        }
        $pages = [];
        foreach (self::PAGES as $page => $key) {
            $pages[$page] = !empty($cp['page'][$key] ?? null);
        }
        return [
            'name' => $zone,
            'zoneid' => (int) ($cp['zoneid'] ?? 0),
            'settings' => $this->settings($cp),
            'has_radmac_secret' => !empty($cp['radmac_secret']),
            'pages' => $pages,
            'macs' => $macs,
            'ips' => $ips,
            'hostnames' => $hostnames,
            'files' => $files,
            'vouchers' => [
                'enable' => self::on($voucher, 'enable'),
                'charset' => (string) ($voucher['charset'] ?? self::CHARSET),
                'rollbits' => (string) ($voucher['rollbits'] ?? '16'),
                'ticketbits' => (string) ($voucher['ticketbits'] ?? '10'),
                'checksumbits' => (string) ($voucher['checksumbits'] ?? '5'),
                'magic' => (string) ($voucher['magic'] ?? ''),
                'publickey' => (string) base64_decode((string) ($voucher['publickey'] ?? '')),
                'has_privatekey' => !empty($voucher['privatekey']),
                'msgnoaccess' => (string) ($voucher['descrmsgnoaccess'] ?? 'Voucher invalid'),
                'msgexpired' => (string) ($voucher['descrmsgexpired'] ?? 'Voucher expired'),
                'rolls' => $rolls,
            ],
            'ha' => [
                'enablebackwardsync' => self::on($cp, 'enablebackwardsync'),
                'backwardsyncip' => (string) ($cp['backwardsyncip'] ?? ''),
                'backwardsyncuser' => (string) ($cp['backwardsyncuser'] ?? ''),
                'has_password' => !empty($cp['backwardsyncpassword']),
            ],
        ];
    }

    protected function state(): array {
        $this->load();
        $zones = [];
        foreach ($this->section('captiveportal') as $zone => $cp) {
            if (is_array($cp)) {
                $zones[] = $this->zone_state((string) $zone, $cp);
            }
        }
        $interfaces = [];
        foreach (get_configured_interface_with_descr() as $name => $description) {
            $interfaces[] = ['value' => $name, 'label' => $description];
        }
        $state = [
            'zones' => $zones,
            'interfaces' => $interfaces,
            'auth_servers' => $this->auth_servers(),
            'accounting_servers' => $this->accounting_servers(),
            'certificates' => $this->certificates(),
            'file_limit' => (int) g_get('captiveportal_element_sizelimit'),
        ];
        if ($this->result !== null) {
            $state['result'] = $this->result;
        }
        return $state;
    }

    protected function save(array $input): void {
        global $cpzone, $cpzoneid;
        $this->load();
        $action = $this->text($input, 'action', 40);
        if ($action === 'zone_add') {
            $this->zone_add($input);
            return;
        }
        $zone = $this->text($input, 'zone', 64);
        $cp = config_get_path('captiveportal', []);
        if ($zone === '' || !is_array($cp) || !isset($cp[$zone]) || !is_array($cp[$zone])) {
            $this->reject('This captive portal zone does not exist.');
        }
        $cpzone = $zone;
        $cpzoneid = $cp[$zone]['zoneid'] ?? null;
        match ($action) {
            'zone_delete' => $this->zone_delete($zone),
            'settings' => $this->save_settings($zone, $input),
            'mac_save', 'mac_delete' => $this->save_mac($zone, $input, $action === 'mac_delete'),
            'ip_save', 'ip_delete' => $this->save_ip($zone, $input, $action === 'ip_delete'),
            'host_save', 'host_delete' => $this->save_host($zone, $input, $action === 'host_delete'),
            'page_upload' => $this->page_upload($zone, $input),
            'page_reset' => $this->page_reset($zone, $input),
            'page_get' => $this->page_get($zone, $input),
            'file_upload' => $this->file_upload($zone, $input),
            'file_delete' => $this->file_delete($zone, $input),
            'voucher_settings' => $this->save_vouchers($zone, $input),
            'roll_save', 'roll_delete' => $this->save_roll($zone, $input, $action === 'roll_delete'),
            'roll_csv' => $this->roll_csv($zone, $input),
            'ha' => $this->save_ha($zone, $input),
            default => $this->reject('Unknown action.'),
        };
    }

    private function zone_add(array $input): void {
        $zone = strtolower($this->text($input, 'zone', 32));
        if (!preg_match('/^[a-z_][a-z0-9_]+$/', $zone)) {
            $this->reject('The zone name needs two or more letters, digits or underscores and cannot start with a digit.');
        }
        if (in_array($zone, array_keys(array_merge(listtags(), listtags_pkg())), true)) {
            $this->reject("The zone name {$zone} is reserved.");
        }
        foreach ($this->section('captiveportal') as $existing => $entry) {
            if (strtolower((string) $existing) === $zone) {
                $this->reject("Zone {$zone} already exists.");
            }
        }
        config_set_path("captiveportal/{$zone}", ['descr' => $this->text($input, 'descr'), 'localauth_priv' => true]);
        pfoui_write_config('Captive portal zone saved');
    }

    private function zone_delete(string $zone): void {
        config_del_path("captiveportal/{$zone}/enable");
        captiveportal_configure_zone(config_get_path("captiveportal/{$zone}", []));
        config_del_path("captiveportal/{$zone}");
        config_del_path("voucher/{$zone}");
        unlink_if_exists("/var/db/captiveportal{$zone}.db");
        unlink_if_exists("/var/db/captiveportal_usedmacs_{$zone}.db");
        unlink_if_exists("/var/db/voucher_{$zone}_*.db");
        pfoui_write_config('Captive portal zone deleted');
        filter_configure();
    }

    private function choices(array $input, string $key, array $allowed): array {
        $values = $input[$key] ?? [];
        if (!is_array($values)) {
            $this->reject("Invalid value for {$key}.");
        }
        foreach ($values as $value) {
            if (!in_array($value, $allowed, true)) {
                $this->reject("Invalid value for {$key}.");
            }
        }
        return array_values(array_unique($values));
    }

    private function save_settings(string $zone, array $input): void {
        global $cpzoneid;
        $zones = config_get_path('captiveportal', []);
        $old = $zones[$zone];
        $text = [];
        foreach (self::TEXT as $key) {
            $text[$key] = $this->text($input, $key, 1024);
        }
        $flags = [];
        foreach (self::FLAGS as $key) {
            $flags[$key] = ($input[$key] ?? false) === true;
        }
        $enable = ($input['enable'] ?? false) === true;
        $interfaces = $this->choices($input, 'cinterface', array_keys(get_configured_interface_with_descr()));
        foreach ($interfaces as $interface) {
            if (link_interface_to_bridge($interface)) {
                $this->reject("The captive portal cannot be used on {$interface}: it is part of a bridge.");
            }
            foreach ($zones as $other => $entry) {
                if ($other !== $zone && in_array($interface, explode(',', (string) ($entry['interface'] ?? '')), true)) {
                    $this->reject("The interface {$interface} is already used by zone {$other}.");
                }
            }
        }
        $servers = array_column($this->auth_servers(), 'value');
        $method = $text['auth_method'];
        if (!in_array($method, ['', 'none', 'authserver', 'radmac'], true)) {
            $this->reject('The authentication method is invalid.');
        }
        $primary = $method === 'none' || $method === '' ? [] : $this->choices($input, 'auth_server', $servers);
        $secondary = $method === 'authserver' ? $this->choices($input, 'auth_server2', $servers) : [];
        if ($enable && (empty($interfaces) || $method === '')) {
            $this->reject('An enabled zone needs an interface and an authentication method.');
        }
        if ($method !== '' && $method !== 'none' && empty($primary)) {
            $this->reject('Select at least one authentication server.');
        }
        if ($method === 'radmac') {
            foreach ($primary as $server) {
                if (!str_starts_with($server, 'radius - ')) {
                    $this->reject('RADIUS MAC authentication needs a RADIUS server.');
                }
            }
            if ($flags['nomacfilter']) {
                $this->reject('RADIUS MAC authentication cannot be used with MAC filtering disabled.');
            }
        }
        $this->number($input, 'maxprocperip', 0, 100);
        foreach (['idletimeout', 'timeout', 'trafficquota'] as $key) {
            $this->number($input, $key, 1, 2147483647);
        }
        foreach (['bwdefaultdn', 'bwdefaultup', 'freelogins_count'] as $key) {
            $this->number($input, $key, 0, 2147483647);
        }
        if ($text['freelogins_resettimeout'] !== '' && !is_numeric($text['freelogins_resettimeout'])) {
            $this->reject('The waiting period must be a number of hours.');
        }
        if ((int) $text['freelogins_count'] >= 1 && (float) $text['freelogins_resettimeout'] <= 0) {
            $this->reject('The waiting period to restore pass-through credits must be above 0 hours.');
        }
        foreach (['preauthurl', 'redirurl', 'blockedmacsurl'] as $key) {
            if ($text[$key] !== '' && (!is_URL($text[$key]) || preg_match('/["\'<>\s\\\\]/', $text[$key]))) {
                $this->reject("{$key} must be a valid URL.");
            }
        }
        if (!in_array($text['radmac_format'], ['', 'default', 'singledash', 'ietf', 'cisco', 'unformatted'], true)) {
            $this->reject('Unknown MAC address format.');
        }
        if ($text['radiusnasid'] !== '' && !preg_match('/^[\x21-\x7e]{3,253}$/', $text['radiusnasid'])) {
            $this->reject('The NAS identifier must be 3 to 253 ASCII characters.');
        }
        if ($flags['radacct_enable']) {
            if (!in_array($text['radacct_server'], $this->accounting_servers(), true)) {
                $this->reject('Select an accounting server.');
            }
            if (!in_array($text['reauthenticateacct'], ['none', 'stopstart', 'stopstartfreeradius', 'interimupdate'], true)) {
                $this->reject('Select how accounting updates are sent.');
            }
        }
        $certificates = array_column($this->certificates(), 'value');
        if ($flags['httpslogin'] && $enable) {
            if (!in_array($text['certref'], $certificates, true)) {
                $this->reject('HTTPS login needs a certificate.');
            }
            if (!is_domain($text['httpsname'])) {
                $this->reject('HTTPS login needs the HTTPS server name.');
            }
        }
        if ($text['httpsname'] !== '' && !is_domain($text['httpsname'])) {
            $this->reject('The HTTPS server name is not valid.');
        }
        if ($text['certref'] !== '' && !in_array($text['certref'], $certificates, true)) {
            $this->reject('Unknown certificate.');
        }
        $concurrent = $this->choice($input, 'noconcurrentlogins', ['disabled', 'multiple', 'last', 'first']);
        $terms = (string) ($input['termsconditions'] ?? '');
        if (strlen($terms) > 65536) {
            $this->reject('The terms and conditions are too long.');
        }
        $secret = $this->text($input, 'radmac_secret', 128);

        $new = $old;
        if (empty($new['zoneid'])) {
            $ids = array_map('intval', array_column($zones, 'zoneid'));
            $new['zoneid'] = (empty($ids) ? 0 : max($ids)) + 2;
            $cpzoneid = $new['zoneid'];
        }
        $new['interface'] = implode(',', $interfaces);
        $new['descr'] = $this->text($input, 'descr');
        foreach (self::TEXT as $key) {
            $new[$key] = $text[$key];
        }
        foreach (self::FLAGS as $key) {
            if ($flags[$key]) {
                $new[$key] = true;
            } else {
                unset($new[$key]);
            }
        }
        if (!$flags['peruserbw']) {
            unset($new['bwdefaultdn'], $new['bwdefaultup']);
        }
        if ($enable) {
            $new['enable'] = true;
        } else {
            unset($new['enable']);
        }
        $new['auth_server'] = implode(',', $primary);
        $new['auth_server2'] = implode(',', $secondary);
        if ($concurrent === 'multiple') {
            unset($new['noconcurrentlogins']);
        } else {
            $new['noconcurrentlogins'] = $concurrent === 'disabled' ? true : $concurrent;
        }
        if ($secret !== '') {
            $new['radmac_secret'] = $secret;
        } elseif (($input['clear_radmac_secret'] ?? false) === true) {
            unset($new['radmac_secret']);
        }
        $new['termsconditions'] = base64_encode(strip_tags($terms));
        if (!is_array($new['page'] ?? null)) {
            $new['page'] = [];
        }
        $reload = false;
        foreach (['nomacfilter', 'peruserbw'] as $key) {
            $reload = $reload || self::on($old, $key) !== self::on($new, $key);
        }
        foreach (['bwdefaultdn', 'bwdefaultup'] as $key) {
            $reload = $reload || ($old[$key] ?? '') !== ($new[$key] ?? '');
        }
        config_set_path("captiveportal/{$zone}", $new);
        pfoui_write_config('Captive portal settings saved');
        filter_configure();
        captiveportal_configure_zone($new, $reload);
    }

    /** The position of the entry whose `$key` is `$value`, or null. */
    private function find(array $rows, string $key, string $value): ?int {
        foreach ($rows as $index => $row) {
            if ((string) ($row[$key] ?? '') === $value) {
                return $index;
            }
        }
        return null;
    }

    /** Position of the entry being edited or deleted, null when adding. */
    private function previous(array $rows, array $input, string $key): ?int {
        $previous = $this->text($input, 'previous');
        if ($previous === '') {
            return null;
        }
        $index = $this->find($rows, $key, $previous);
        if ($index === null) {
            $this->reject('The list changed in the meantime. Reload it and try again.');
        }
        return $index;
    }

    private function bandwidth(array $input, array $entry): array {
        foreach (['bw_up', 'bw_down'] as $key) {
            $value = $this->number($input, $key, 1, 999999);
            if ($value === '') {
                unset($entry[$key]);
            } else {
                $entry[$key] = $value;
            }
        }
        return $entry;
    }

    private function store_list(string $path, array $rows, string $sort, string $message): void {
        $rows = array_values($rows);
        usort($rows, fn($a, $b) => strcmp((string) ($a[$sort] ?? ''), (string) ($b[$sort] ?? '')));
        config_set_path($path, $rows);
        pfoui_write_config($message);
    }

    private function save_mac(string $zone, array $input, bool $delete): void {
        $path = "captiveportal/{$zone}/passthrumac";
        $rows = $this->rows($path);
        $index = $this->previous($rows, $input, 'mac');
        $old = $index === null ? null : $rows[$index];
        if ($delete) {
            if ($index === null) {
                $this->reject('Nothing to delete.');
            }
            captiveportal_passthrumac_delete_entry($old);
            unset($rows[$index]);
            config_set_path($path, array_values($rows));
            pfoui_write_config('Captive portal passthrough MAC deleted');
            return;
        }
        [$mac, $mask] = array_pad(explode('/', $this->text($input, 'mac', 24), 2), 2, null);
        $mac = strtolower(str_replace('-', ':', trim($mac)));
        if (!is_macaddr($mac)) {
            $this->reject('A valid MAC address is required.');
        }
        foreach (get_interface_list() as $interface) {
            if ($mac === strtolower((string) ($interface['mac'] ?? ''))) {
                $this->reject("The MAC address {$mac} belongs to a local interface.");
            }
        }
        if ($mask !== null) {
            if (!ctype_digit($mask) || (int) $mask < 1 || (int) $mask > 48) {
                $this->reject('The MAC address mask must be between 1 and 48.');
            }
            $mac .= "/{$mask}";
        }
        $other = $this->find($rows, 'mac', $mac);
        if ($other !== null && $other !== $index) {
            $this->reject("{$mac} already exists.");
        }
        $entry = $this->bandwidth($input, [
            'action' => $this->choice($input, 'mac_action', ['pass', 'block']),
            'mac' => $mac,
            'descr' => $this->text($input, 'descr'),
        ]);
        $username = $this->text($input, 'username', 128);
        if ($username !== '') {
            $entry['username'] = $username;
        }
        if ($index === null) {
            $rows[] = $entry;
        } else {
            $rows[$index] = $entry;
        }
        $this->store_list($path, $rows, 'mac', 'Captive portal passthrough MAC saved');
        if (config_path_enabled("captiveportal/{$zone}")) {
            captiveportal_passthrumac_delete_entry($old ?? $entry);
            captiveportal_ether_configure_entry($entry, 'passthrumac');
        }
    }

    private function save_ip(string $zone, array $input, bool $delete): void {
        $path = "captiveportal/{$zone}/allowedip";
        $rows = $this->rows($path);
        $index = $this->previous($rows, $input, 'ip');
        $old = $index === null ? null : $rows[$index];
        if ($delete) {
            if ($index === null) {
                $this->reject('Nothing to delete.');
            }
            if (config_path_enabled("captiveportal/{$zone}")) {
                captiveportal_ether_delete_entry($old, 'allowedhosts');
            }
            unset($rows[$index]);
            config_set_path($path, array_values($rows));
            pfoui_write_config('Captive portal allowed IPs saved');
            return;
        }
        $ip = $this->text($input, 'ip', 64);
        if (!is_ipaddr($ip)) {
            $this->reject('A valid IP address is required.');
        }
        $sn = $this->number($input, 'sn', 1, 32);
        if ($sn === '') {
            $this->reject('A subnet mask is required.');
        }
        $other = $this->find($rows, 'ip', $ip);
        if ($other !== null && $other !== $index) {
            $this->reject("{$ip} is already allowed.");
        }
        $entry = $this->bandwidth($input, [
            'ip' => $ip,
            'sn' => $sn,
            'descr' => $this->text($input, 'descr'),
            'dir' => $this->choice($input, 'dir', ['both', 'from', 'to']),
        ]);
        if ($index === null) {
            $rows[] = $entry;
        } else {
            $rows[$index] = $entry;
        }
        $this->store_list($path, $rows, 'ip', 'Captive portal allowed IPs saved');
        if (config_path_enabled("captiveportal/{$zone}")) {
            if ($old !== null) {
                captiveportal_ether_delete_entry($old, 'allowedhosts');
            }
            captiveportal_allowedip_configure_entry($entry);
        }
    }

    private function save_host(string $zone, array $input, bool $delete): void {
        $path = "captiveportal/{$zone}/allowedhostname";
        $rows = $this->rows($path);
        $previous = $this->text($input, 'previous');
        if ($previous !== '') {
            $previous = (string) (idn_to_ascii($previous) ?: $previous);
        }
        $index = $previous === '' ? null : $this->find($rows, 'hostname', $previous);
        if ($previous !== '' && $index === null) {
            $this->reject('The list changed in the meantime. Reload it and try again.');
        }
        $entry = null;
        if (!$delete) {
            $name = $this->text($input, 'hostname', 253);
            $name = $name === '' ? '' : (string) idn_to_ascii($name);
            if (!is_hostname($name)) {
                $this->reject('A valid host name is required.');
            }
            $other = $this->find($rows, 'hostname', $name);
            if ($other !== null && $other !== $index) {
                $this->reject('This host name is already allowed.');
            }
            $entry = $index === null ? [] : $rows[$index];
            $entry['hostname'] = $name;
            $entry['dir'] = $this->choice($input, 'dir', ['both', 'from', 'to']);
            $entry['descr'] = $this->text($input, 'descr');
            $entry = $this->bandwidth($input, $entry);
        } elseif ($index === null) {
            $this->reject('Nothing to delete.');
        }
        # The rules are named after list positions: remove them all before the list changes
        if (!empty($rows)) {
            captiveportal_allowedhostname_cleanup();
        }
        if ($delete) {
            unset($rows[$index]);
        } elseif ($index === null) {
            $rows[] = $entry;
        } else {
            $rows[$index] = $entry;
        }
        $this->store_list($path, $rows, 'hostname', 'Captive portal allowed hostnames saved');
        captiveportal_allowedhostname_configure();
    }

    private function content(array $input): string {
        $content = base64_decode((string) ($input['content'] ?? ''), true);
        if ($content === false || $content === '') {
            $this->reject('The file is empty or could not be read.');
        }
        if (strlen($content) > 4194304) {
            $this->reject('The file is larger than 4 MB.');
        }
        return $content;
    }

    /** Applies the stored zone, so an enabled portal serves the new pages and files. */
    private function reconfigure(string $zone, string $message): void {
        pfoui_write_config($message);
        filter_configure();
        captiveportal_configure_zone(config_get_path("captiveportal/{$zone}", []));
    }

    private function page_upload(string $zone, array $input): void {
        $page = $this->choice($input, 'page', ['html', 'err', 'logout', 'logo', 'background']);
        $content = $this->content($input);
        if (isset(self::PAGES[$page])) {
            if (strlen($content) > 1048576) {
                $this->reject('A portal page cannot be larger than 1 MB.');
            }
            config_set_path("captiveportal/{$zone}/page/" . self::PAGES[$page], base64_encode($content));
            $this->reconfigure($zone, 'Captive portal page uploaded');
            return;
        }
        $temporary = tempnam('/tmp', 'cpimage');
        file_put_contents($temporary, $content);
        $type = is_supported_image($temporary);
        if ($type === false) {
            unlink($temporary);
            $this->reject('Unsupported image type.');
        }
        $name = "captiveportal-{$page}" . image_type_to_extension($type, true);
        $elements = [];
        foreach ($this->rows("captiveportal/{$zone}/element") as $element) {
            if (str_contains((string) ($element['name'] ?? ''), "captiveportal-{$page}")) {
                $this->unlink_element((string) $element['name']);
            } else {
                $elements[] = $element;
            }
        }
        rename($temporary, g_get('captiveportal_path') . "/{$name}");
        chmod(g_get('captiveportal_path') . "/{$name}", 0644);
        $elements[] = ['name' => $name, 'size' => strlen($content), 'nocontent' => true];
        config_set_path("captiveportal/{$zone}/element", $elements);
        $this->reconfigure($zone, 'Captive portal image uploaded');
    }

    private function page_reset(string $zone, array $input): void {
        $page = $this->choice($input, 'page', array_keys(self::PAGES));
        config_del_path("captiveportal/{$zone}/page/" . self::PAGES[$page]);
        $this->reconfigure($zone, "Captive Portal: zone {$zone}: Restore default {$page} page");
    }

    private function page_get(string $zone, array $input): void {
        $page = $this->choice($input, 'page', array_keys(self::PAGES));
        $content = (string) config_get_path("captiveportal/{$zone}/page/" . self::PAGES[$page], '');
        if ($content === '') {
            $this->reject('The default page is in use.');
        }
        $this->result = ['filename' => "{$page}.html", 'content' => $content];
    }

    private function unlink_element(string $name): void {
        if ($name === '' || basename($name) !== $name) {
            return;
        }
        @unlink(g_get('captiveportal_element_path') . "/{$name}");
        @unlink(g_get('captiveportal_path') . "/{$name}");
    }

    private function file_upload(string $zone, array $input): void {
        $name = $this->text($input, 'name', 128);
        if (!preg_match('/^[A-Za-z0-9 ._\-]+$/', $name) || str_contains($name, '..')) {
            $this->reject('The file name may only contain letters, digits, spaces, dots, dashes and underscores.');
        }
        if (stripos($name, 'captiveportal-') === false && $name !== 'favicon.ico') {
            $name = "captiveportal-{$name}";
        }
        $content = $this->content($input);
        $elements = $this->rows("captiveportal/{$zone}/element");
        $total = strlen($content);
        foreach ($elements as $element) {
            if (($element['name'] ?? '') === $name) {
                $this->reject("A file with the name {$name} already exists.");
            }
            if (!isset($element['nocontent'])) {
                $total += (int) ($element['size'] ?? 0);
            }
        }
        if ($total > g_get('captiveportal_element_sizelimit')) {
            $this->reject('The total size of all files may not exceed ' .
                format_bytes(g_get('captiveportal_element_sizelimit')) . '.');
        }
        $elements[] = ['name' => $name, 'size' => strlen($content), 'content' => base64_encode($content)];
        $this->store_list("captiveportal/{$zone}/element", $elements, 'name', 'Captive portal file manager: file uploaded');
        captiveportal_write_elements();
    }

    private function file_delete(string $zone, array $input): void {
        $elements = $this->rows("captiveportal/{$zone}/element");
        $index = $this->find($elements, 'name', $this->text($input, 'name', 255));
        if ($index === null) {
            $this->reject('This file does not exist.');
        }
        $this->unlink_element((string) $elements[$index]['name']);
        unset($elements[$index]);
        config_set_path("captiveportal/{$zone}/element", array_values($elements));
        pfoui_write_config('Captive portal file manager: file deleted');
    }

    private function key(array $input, string $key, string $marker): string {
        $value = trim((string) ($input[$key] ?? ''));
        if ($value === '') {
            return '';
        }
        if (strlen($value) > 4096 || !str_contains($value, $marker) || str_contains($value, "\0")) {
            $this->reject($key === 'publickey' ? 'This does not look like an RSA public key.' :
                'This does not look like an RSA private key.');
        }
        return $value . "\n";
    }

    private function save_vouchers(string $zone, array $input): void {
        $enable = ($input['enable'] ?? false) === true;
        $voucher = $this->section("voucher/{$zone}");
        $charset = $this->text($input, 'charset', 128);
        if ($charset !== '' && (strlen($charset) < 2 || str_contains($charset, '"') || str_contains($charset, ','))) {
            $this->reject('The character set needs two or more characters, without double quotes or commas.');
        }
        $rollbits = $this->number($input, 'rollbits', 1, 31);
        $ticketbits = $this->number($input, 'ticketbits', 1, 16);
        $checksumbits = $this->number($input, 'checksumbits', 0, 31);
        $magic = $this->number($input, 'magic', 0, PHP_INT_MAX);
        if ($enable && ($charset === '' || $rollbits === '' || $ticketbits === '' || $checksumbits === '')) {
            $this->reject('The character set and the roll, ticket and checksum bits are required.');
        }
        $public = $this->key($input, 'publickey', 'BEGIN PUBLIC KEY');
        $private = $this->key($input, 'privatekey', 'BEGIN RSA PRIVATE KEY');
        if ($magic === '') {
            $magic = (string) ($voucher['magic'] ?? random_int(1, 2147483647));
        }
        if (empty($voucher['exponent'])) {
            $voucher['exponent'] = (string) (random_int(2500, 32767) * 2 + 1);
        }
        $generate = ($input['generate_keys'] ?? false) === true;
        if ($generate || ($enable && $public === '' && empty($voucher['publickey']))) {
            $handle = popen('/usr/local/bin/voucher -g 64 -e ' . escapeshellarg((string) (int) $voucher['exponent']), 'r');
            $output = $handle === false ? '' : (string) stream_get_contents($handle);
            if ($handle !== false) {
                pclose($handle);
            }
            [$new_private, $new_public] = array_pad(explode("\0", $output), 2, '');
            if ($new_private === '' || $new_public === '') {
                $this->reject('Could not generate the voucher keys.');
            }
            $public = $new_public;
            $private = $new_private;
        }
        if ($enable) {
            $voucher['enable'] = true;
        } else {
            unset($voucher['enable']);
        }
        $voucher['charset'] = $charset;
        $voucher['rollbits'] = $rollbits;
        $voucher['ticketbits'] = $ticketbits;
        $voucher['checksumbits'] = $checksumbits;
        $voucher['magic'] = $magic;
        if ($public !== '') {
            $voucher['publickey'] = base64_encode($public);
        }
        if ($private !== '') {
            $voucher['privatekey'] = base64_encode($private);
        } elseif (($input['clear_privatekey'] ?? false) === true) {
            $voucher['privatekey'] = '';
        }
        $voucher['descrmsgnoaccess'] = $this->text($input, 'msgnoaccess');
        $voucher['descrmsgexpired'] = $this->text($input, 'msgexpired');
        config_set_path("voucher/{$zone}", $voucher);
        pfoui_write_config('Updated vouchers settings');
        voucher_configure_zone();
        captiveportal_configure_zone(config_get_path("captiveportal/{$zone}", []));
    }

    private function save_roll(string $zone, array $input, bool $delete): void {
        $path = "voucher/{$zone}/roll";
        $rows = $this->rows($path);
        $index = $this->previous($rows, $input, 'number');
        if ($delete) {
            if ($index === null) {
                $this->reject('Nothing to delete.');
            }
            $lock = lock("voucher{$zone}", LOCK_EX);
            voucher_unlink_db((int) $rows[$index]['number']);
            unset($rows[$index]);
            config_set_path($path, array_values($rows));
            unlock($lock);
            pfoui_write_config('Deleted voucher roll');
            return;
        }
        if (!config_path_enabled("voucher/{$zone}")) {
            $this->reject('Enable vouchers before adding rolls.');
        }
        $maximum_number = (1 << (int) config_get_path("voucher/{$zone}/rollbits")) - 1;
        $maximum_count = (1 << (int) config_get_path("voucher/{$zone}/ticketbits")) - 1;
        $number = $this->number($input, 'number', 0, $maximum_number - 1);
        $count = $this->number($input, 'count', 1, $maximum_count);
        $minutes = $this->number($input, 'minutes', 1, 2147483647);
        if ($number === '' || $count === '' || $minutes === '') {
            $this->reject('The roll number, the count and the minutes per ticket are required.');
        }
        foreach ($rows as $other => $row) {
            if ($other !== $index && (int) ($row['number'] ?? -1) === (int) $number) {
                $this->reject("Roll number {$number} already exists.");
            }
        }
        $roll = $index === null ? [] : $rows[$index];
        $previous = $index === null ? null : (int) $roll['number'];
        $recreate = (int) $count !== (int) ($roll['count'] ?? 0);
        $roll['zone'] = $zone;
        $roll['number'] = (int) $number;
        $roll['minutes'] = (int) $minutes;
        $roll['descr'] = $this->text($input, 'descr');

        $lock = lock("voucher{$zone}", LOCK_EX);
        if ($recreate) {
            $roll['count'] = (int) $count;
            $roll['used'] = base64_encode(str_repeat("\000", ($roll['count'] >> 3) + 1));
            $roll['active'] = [];
        } else {
            $roll['used'] = base64_encode(voucher_read_used_db($previous));
            $active = [];
            foreach (voucher_read_active_db($previous) as $voucher => $line) {
                [$timestamp, $duration] = explode(',', $line);
                $active[] = ['voucher' => $voucher, 'timestamp' => $timestamp, 'minutes' => $duration];
            }
            $roll['active'] = $active;
        }
        $renamed = $previous !== null && $previous !== $roll['number'];
        if ($recreate || $renamed) {
            $records = [];
            foreach ($roll['active'] as $row) {
                $records[$row['voucher']] = "{$row['timestamp']},{$row['minutes']}";
            }
            voucher_write_used_db($roll['number'], $roll['used']);
            voucher_write_active_db($roll['number'], $records);
            if ($renamed) {
                voucher_unlink_db($previous);
            }
            if (captiveportal_xmlrpc_sync_get_details($ip, $port, $user, $password)) {
                $client = new \pfsense_xmlrpc_client();
                $client->setConnectionData($ip, $port, $user, $password);
                $client->set_noticefile('CaptivePortalVouchersSync');
                $arguments = [
                    'active_and_used_vouchers_bitmasks' => [$roll['number'] => base64_decode($roll['used'])],
                    'active_vouchers' => [$roll['number'] => $records],
                ];
                $client->xmlrpc_method('captive_portal_sync', ['op' => 'write_vouchers', 'zone' => $zone,
                    'arguments' => base64_encode(serialize($arguments))]);
            }
        }
        $roll['lastsync'] = time();
        unlock($lock);
        if ($index === null) {
            $rows[] = $roll;
        } else {
            $rows[$index] = $roll;
        }
        config_set_path($path, array_values($rows));
        pfoui_write_config('Captive portal vouchers edited');
    }

    private function roll_csv(string $zone, array $input): void {
        global $g;
        $rows = $this->rows("voucher/{$zone}/roll");
        $index = $this->find($rows, 'number', $this->text($input, 'number', 12));
        if ($index === null) {
            $this->reject('This voucher roll does not exist.');
        }
        $private = (string) base64_decode((string) config_get_path("voucher/{$zone}/privatekey", ''));
        if (!str_contains($private, 'BEGIN RSA PRIVATE KEY')) {
            $this->reject('The private RSA key is needed to print vouchers.');
        }
        $settings = "{$g['varetc_path']}/voucher_{$zone}.cfg";
        if (!file_exists($settings)) {
            $this->reject('Enable vouchers before exporting a roll.');
        }
        $key = "{$g['varetc_path']}/voucher_{$zone}.private";
        $handle = fopen($key, 'w');
        if ($handle === false) {
            $this->reject('Cannot write the private key file.');
        }
        chmod($key, 0600);
        fwrite($handle, $private);
        fclose($handle);
        $number = (int) $rows[$index]['number'];
        $output = (string) shell_exec('/usr/local/bin/voucher -c ' . escapeshellarg($settings) .
            ' -p ' . escapeshellarg($key) . ' ' . escapeshellarg((string) $number) .
            ' ' . escapeshellarg((string) (int) $rows[$index]['count']));
        @unlink($key);
        $this->result = [
            'filename' => "vouchers_{$zone}_roll{$number}.csv",
            'content' => base64_encode(preg_replace('/" /', '"', $output)),
        ];
    }

    private function save_ha(string $zone, array $input): void {
        global $cpzone;
        $enable = ($input['enablebackwardsync'] ?? false) === true;
        $ip = $this->text($input, 'backwardsyncip', 64);
        $user = $this->text($input, 'backwardsyncuser', 64);
        $password = $this->text($input, 'backwardsyncpassword', 256);
        $stored = (string) config_get_path("captiveportal/{$zone}/backwardsyncpassword", '');
        if ($ip !== '' && !is_ipaddr($ip)) {
            $this->reject('The primary node address must be an IP address.');
        }
        if ($ip !== '' && is_ipaddr_configured($ip)) {
            $this->reject('This node uses that address. Enter the address of the primary node.');
        }
        if ($enable && ($ip === '' || $user === '' || ($password === '' && $stored === ''))) {
            $this->reject('The primary node address, user name and password are required.');
        }
        # A stored password is only sent to the node it was entered for
        if ($password === '' && $ip !== (string) config_get_path("captiveportal/{$zone}/backwardsyncip", '')) {
            if ($enable) {
                $this->reject('Enter the password again for a different primary node.');
            }
            $stored = '';
        }
        $password = $password !== '' ? $password : $stored;
        $this->set_or_delete("captiveportal/{$zone}/enablebackwardsync", $enable);
        config_set_path("captiveportal/{$zone}/backwardsyncip", $ip);
        config_set_path("captiveportal/{$zone}/backwardsyncuser", $user);
        config_set_path("captiveportal/{$zone}/backwardsyncpassword", $password);
        if ($enable) {
            $port = config_get_path('system/webgui/port');
            if (empty($port)) {
                $port = config_get_path('system/webgui/protocol') === 'http' ? '80' : '443';
            }
            $client = new \pfsense_xmlrpc_client();
            $client->setConnectionData($ip, $port, $user, $password);
            $response = $client->xmlrpc_method('captive_portal_sync', ['op' => 'get_databases', 'zone' => $zone]);
            if (!is_array($response)) {
                $this->reject($client->get_error() ?: 'Error during communication with the primary node.');
            }
            $cpzone = $zone;
            foreach (unserialize_data(base64_decode($response['connected_users']), []) as $session) {
                $attributes = [];
                foreach (['allow_time', 'session_timeout', 'idle_timeout', 'session_terminate_time', 'interim_interval'] as $key) {
                    $attributes[$key] = $session[$key];
                }
                $attributes['maxbytes'] = $session['traffic_quota'];
                portal_allow($session['ip'], $session['mac'], $session['username'], base64_decode($session['bpassword']),
                    null, $attributes, captiveportal_get_next_dn_ruleno('auth'), $session['authmethod'],
                    $session['context'], $session['sessionid']);
            }
            foreach (unserialize_data(base64_decode($response['expired_vouchers']), []) as $roll => $used) {
                voucher_write_used_db($roll, $used);
            }
            foreach (unserialize_data(base64_decode($response['active_vouchers']), []) as $roll => $vouchers) {
                voucher_write_active_db($roll, $vouchers);
            }
            captiveportal_write_usedmacs_db(unserialize_data(base64_decode($response['usedmacs']), []));
        }
        pfoui_write_config('Updated captiveportal backward HA settings');
    }
}
