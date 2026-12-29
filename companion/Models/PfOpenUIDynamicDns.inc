<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\IntegerField;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the three tabs of Services > Dynamic DNS. It stores what the stock pages store and calls the same
 * pfSense functions. Passwords and TSIG keys are never returned; leaving one empty on a save keeps the stored one.
 */
class PfOpenUIDynamicDns extends Model {
    public StringField $kind;
    public StringField $action;
    public IntegerField $index;
    public StringField $expect;
    public ObjectField $entry;
    public ObjectField $state;

    private const PATHS = [
        'client' => 'dyndnses/dyndns',
        'rfc2136' => 'dnsupdates/dnsupdate',
        'checkip' => 'checkipservices/checkipservice',
    ];
    # The key that names an entry, so a stale list cannot change the wrong one.
    private const NAMES = ['client' => 'host', 'rfc2136' => 'host', 'checkip' => 'name'];
    private const NO_USERNAME = [
        'cloudflare', 'cloudflare-v6', 'desec', 'desec-v6', 'digitalocean', 'digitalocean-v6', 'dnsmadeeasy',
        'freedns', 'freedns-v6', 'freedns2', 'freedns2-v6', 'gandi-livedns', 'gandi-livedns-v6', 'linode',
        'linode-v6', 'namecheap', 'yandex', 'yandex-v6', 'dnsexit',
    ];
    private const APEX = [
        'digitalocean', 'digitalocean-v6', 'godaddy', 'godaddy-v6', 'luadns', 'luadns-v6', 'namecheap',
    ];
    private const WILDCARD = [
        'desec', 'desec-v6', 'digitalocean', 'digitalocean-v6', 'godaddy', 'godaddy-v6', 'googledomains', 'luadns',
        'luadns-v6', 'namecheap',
    ];
    private const HOST_PLUS_DOMAIN = [
        'azure', 'azurev6', 'cloudflare', 'cloudflare-v6', 'gandi-livedns', 'gandi-livedns-v6', 'hover', 'linode',
        'linode-v6', 'name.com', 'name.com-v6', 'noip', 'porkbun', 'porkbun-v6', 'yandex', 'yandex-v6',
    ];
    private const ALGORITHMS = [
        'hmac-md5', 'hmac-sha1', 'hmac-sha224', 'hmac-sha256', 'hmac-sha384', 'hmac-sha512',
    ];

    private array $addresses = [];

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->kind = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            help_text: 'client, rfc2136 or checkip.',
        );
        $this->action = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            help_text: 'save, delete, toggle or force.',
        );
        $this->index = new IntegerField(
            default: -1,
            write_only: true,
            minimum: -1,
            help_text: 'The position of the client, or -1 for a new one.',
        );
        $this->expect = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            help_text: 'The hostname or name expected at this position.',
        );
        $this->entry = new ObjectField(
            default: null,
            allow_null: true,
            write_only: true,
            sensitive: true,
            help_text: 'The values to save.',
        );
        $this->state = new ObjectField(default: null, allow_null: true, read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        # Building the state may ask the check IP service, so it is only done for reads here.
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
            return [];
        }
        return ['state' => $this->build_state()];
    }

    public function _create(): void {
        $this->load_pfsense();
        set_time_limit(0);

        $kind = $this->kind->value;
        $action = $this->action->value;
        if (!isset(self::PATHS[$kind])) {
            $this->refuse('Unknown kind of client.');
        }
        if (!in_array($action, ['save', 'delete', 'toggle', 'force'], true)) {
            $this->refuse('Unknown action.');
        }

        $index = $this->index->value;
        $rows = config_get_path(self::PATHS[$kind], []);
        $current = $index >= 0 ? ($rows[$index] ?? null) : null;
        # The position after the last check IP service is the built-in one, which can only be switched on and off.
        $builtin = $kind === 'checkip' && $action === 'toggle' && $index === count($rows);
        if (!$builtin && !($action === 'save' && $index === -1)) {
            if (!is_array($current) || (string) ($current[self::NAMES[$kind]] ?? '') !== $this->expect->value) {
                $this->refuse('The list changed on the firewall. Reload it and try again.');
            }
        }

        ob_start();
        try {
            if ($builtin) {
                $this->toggle_builtin();
            } elseif ($action === 'save') {
                $method = "save_{$kind}";
                $this->$method($index, $current, $this->entry->value ?? []);
            } else {
                $this->change($kind, $action, $index, $current);
            }
        } finally {
            ob_end_clean();
        }

        $this->state->value = $this->build_state();
    }

    private function load_pfsense(): void {
        require_once 'util.inc';
        require_once 'interfaces.inc';
        require_once 'gwlb.inc';
        require_once 'services.inc';
    }

    private function refuse(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_DYNDNS_REFUSED');
    }

    private static function on(array $row, string $key): bool {
        # A stored flag is an empty element; a flag set to false in this request is not written at all.
        return isset($row[$key]) && $row[$key] !== false;
    }

    private function hostname(array $row): string {
        global $dyndns_split_domain_types;
        if (in_array($row['type'] ?? '', $dyndns_split_domain_types)) {
            return ($row['host'] ?? '') . '.' . ($row['domainname'] ?? '');
        }
        return (string) ($row['host'] ?? '');
    }

    private function client_cache(array $row): string {
        $key = ($row['interface'] ?? '') . '|' . ($row['type'] ?? '') . '|' . $this->hostname($row) . '|' .
            ($row['id'] ?? '');
        return g_get('conf_path') . '/dyndns_' . hash('xxh3', $key);
    }

    private static function cached(string $file): ?string {
        return file_exists($file) ? explode('|', (string) file_get_contents($file))[0] : null;
    }

    private function check_ip(string $interface, ?string $mode, int $family): mixed {
        $key = "{$interface}|{$mode}|{$family}";
        if (!array_key_exists($key, $this->addresses)) {
            $this->addresses[$key] = dyndnsCheckIP($interface, $mode, $family);
        }
        return $this->addresses[$key];
    }

    private function interface_choices(): array {
        $list = [];
        foreach (get_configured_interface_with_descr() as $id => $descr) {
            $list[$id] = $descr;
        }
        foreach (array_keys(return_gateway_groups_array()) as $name) {
            $list[$name] = "GW Group {$name}";
        }
        return $list;
    }

    private function source_choices(): array {
        return ['' => 'Default (use Interface above)', 'none' => 'Do not specify'] + get_possible_listen_ips();
    }

    private static function choices(array $map): array {
        $list = [];
        foreach ($map as $value => $label) {
            $list[] = ['value' => (string) $value, 'label' => (string) $label];
        }
        return $list;
    }

    private function providers(): array {
        $values = explode(' ', DYNDNS_PROVIDER_VALUES);
        $labels = explode(',', DYNDNS_PROVIDER_DESCRIPTIONS);
        $list = [];
        foreach ($values as $i => $value) {
            $list[$value] = trim($labels[$i] ?? $value);
        }
        return $list;
    }

    private function build_state(): array {
        global $factory_default_checkipservice;
        $this->load_pfsense();
        $this->addresses = [];

        $clients = [];
        foreach (config_get_path(self::PATHS['client'], []) as $index => $row) {
            if (is_array($row) && !empty($row)) {
                $clients[] = $this->client_state($index, $row);
            }
        }

        $rfc2136 = [];
        foreach (config_get_path(self::PATHS['rfc2136'], []) as $index => $row) {
            if (is_array($row) && !empty($row)) {
                $rfc2136[] = $this->rfc2136_state($index, $row);
            }
        }

        $services = config_get_path(self::PATHS['checkip'], []);
        $default = $factory_default_checkipservice;
        if (config_path_enabled('checkipservices', 'disable_factory_default')) {
            unset($default['enable']);
        }
        $services[] = $default;
        $checkip = [];
        foreach ($services as $index => $row) {
            $checkip[] = [
                'index' => $index,
                'enabled' => self::on($row, 'enable'),
                'name' => (string) ($row['name'] ?? ''),
                'url' => (string) ($row['url'] ?? ''),
                'username' => (string) ($row['username'] ?? ''),
                'has_password' => !empty($row['password']),
                'verifysslpeer' => self::on($row, 'verifysslpeer'),
                'curl_proxy' => self::on($row, 'curl_proxy'),
                'descr' => (string) ($row['descr'] ?? ''),
                'is_default' => $index === count($services) - 1,
            ];
        }

        return [
            'clients' => $clients,
            'rfc2136' => $rfc2136,
            'checkip' => $checkip,
            'providers' => self::choices($this->providers()),
            'interfaces' => self::choices($this->interface_choices()),
            'sources' => self::choices($this->source_choices()),
            'has_proxy' => !empty(config_get_path('system/proxyurl')),
        ];
    }

    private function client_state(int $index, array $row): array {
        $cache = $this->client_cache($row);
        $mode = $row['check_ip_mode'] ?? null;
        $family = AF_INET;
        $cached = self::cached("{$cache}.cache");
        if ($cached === null) {
            $family = AF_INET6;
            $cached = self::cached("{$cache}_v6.cache");
        }

        $text = [];
        foreach (['type', 'host', 'domainname', 'username', 'zoneid', 'ttl', 'maxcacheage', 'updateurl',
            'resultmatch', 'mx', 'descr'] as $key) {
            $text[$key] = (string) ($row[$key] ?? '');
        }
        $flags = [];
        foreach (['wildcard', 'proxied', 'verboselog', 'curl_ipresolve_v4', 'curl_ssl_verifypeer',
            'curl_proxy'] as $key) {
            $flags[$key] = self::on($row, $key);
        }

        return $text + $flags + [
            'index' => $index,
            'enabled' => self::on($row, 'enable'),
            'interface' => str_replace('_stf', '', (string) ($row['interface'] ?? '')),
            'requestif' => str_replace('_stf', '', (string) ($row['requestif'] ?? '')),
            'check_ip_mode' => $mode ?: 'default',
            'hostname' => $this->hostname($row),
            'has_password' => !empty($row['password']),
            'cached_ip' => $cached,
            'up_to_date' => $cached === null
                ? null
                : $this->check_ip((string) $row['interface'], $mode, $family) == $cached,
        ];
    }

    private function rfc2136_state(int $index, array $row): array {
        $key = ($row['interface'] ?? '') . '|' . ($row['host'] ?? '') . '|' . ($row['server'] ?? '');
        $cache = g_get('conf_path') . '/dyndns_rfc2136_' . hash('xxh3', $key);
        $interface = get_failover_interface($row['interface'] ?? '');
        $ipv4 = self::cached("{$cache}.cache");
        $ipv6 = self::cached("{$cache}_v6.cache");

        $current4 = null;
        if ($ipv4 !== null) {
            $address = self::on($row, 'usepublicip')
                ? $this->check_ip((string) $interface, null, AF_INET)
                : get_interface_ip($interface);
            $current4 = $address == $ipv4;
        }

        $text = [];
        foreach (['host', 'zone', 'ttl', 'keyname', 'keyalgorithm', 'server', 'interface', 'updatesource',
            'updatesourcefamily', 'descr'] as $field) {
            $text[$field] = (string) ($row[$field] ?? '');
        }

        return $text + [
            'index' => $index,
            'enabled' => self::on($row, 'enable'),
            'usetcp' => self::on($row, 'usetcp'),
            'usepublicip' => self::on($row, 'usepublicip'),
            'recordtype' => ($row['recordtype'] ?? '') ?: 'both',
            'has_key' => !empty($row['keydata']),
            'cached_ipv4' => $ipv4,
            'cached_ipv6' => $ipv6,
            'ipv4_current' => $current4,
            'ipv6_current' => $ipv6 === null ? null : get_interface_ipv6($interface) == $ipv6,
        ];
    }

    /** The text of one value of the entry, refused when it is not text or holds control characters. */
    private function text(array $entry, string $key): string {
        $value = $entry[$key] ?? '';
        if (is_int($value)) {
            $value = (string) $value;
        }
        if (!is_string($value) || strlen($value) > 4096 || preg_match('/[\x00-\x1f\x7f]/', $value)) {
            $this->refuse("The value of {$key} is not valid.");
        }
        return trim($value);
    }

    private function need(string $value, string $label): void {
        if ($value === '') {
            $this->refuse("The field {$label} is required.");
        }
    }

    private function save_client(int $index, ?array $current, array $entry): void {
        global $dyndns_split_domain_types;

        # A copy takes the stored password of the client it was copied from.
        $source = $current;
        if ($current === null && isset($entry['copy_of']) && is_int($entry['copy_of'])) {
            $source = config_get_path(self::PATHS['client'] . "/{$entry['copy_of']}");
        }

        $v = [];
        foreach (['type', 'interface', 'requestif', 'check_ip_mode', 'host', 'domainname', 'username', 'zoneid',
            'ttl', 'maxcacheage', 'updateurl', 'mx', 'descr'] as $key) {
            $v[$key] = $this->text($entry, $key);
        }
        $password = $entry['password'] ?? '';
        $resultmatch = $entry['resultmatch'] ?? '';
        if (!is_string($password) || !is_string($resultmatch) || strlen($resultmatch) > 4096) {
            $this->refuse('The password or result match is not valid.');
        }

        $type = $v['type'];
        if (!array_key_exists($type, $this->providers())) {
            $this->refuse('Unknown service type.');
        }
        $interfaces = $this->interface_choices();
        if (!isset($interfaces[$v['interface']])) {
            $this->refuse('Unknown interface to monitor.');
        }
        if ($v['requestif'] === '') {
            $v['requestif'] = $v['interface'];
        }
        if (!isset($interfaces[$v['requestif']])) {
            $this->refuse('Unknown interface to send the update from.');
        }
        $mode = $v['check_ip_mode'] ?: 'default';
        if (!in_array($mode, ['default', 'always', 'never'], true)) {
            $this->refuse('The specified option for Check IP Mode is invalid.');
        }

        $custom = $type === 'custom' || $type === 'custom-v6';
        $stored = $password === '' && !empty($source['password']);
        if ($custom) {
            $this->need($v['updateurl'], 'Update URL');
        } else {
            if ($type !== 'dnsomatic') {
                $this->need($v['host'], 'Hostname');
            }
            if (!$stored) {
                $this->need($password, 'Password');
            }
            if (!in_array($type, self::NO_USERNAME, true)) {
                $this->need($v['username'], 'Username');
            }
            if (in_array($type, $dyndns_split_domain_types)) {
                $this->need($v['domainname'], 'Domain name');
            }
            if ($v['username'] !== '' && preg_match('/[^a-z0-9\-\+.@_:#]/i', $v['username'])) {
                $this->refuse('The username contains invalid characters.');
            }
            if ($type !== 'dnsomatic') {
                $this->check_host($type, $v['host'], $v['domainname']);
            }
        }
        if ($v['mx'] !== '' && !is_domain($v['mx'])) {
            $this->refuse('The MX contains invalid characters.');
        }
        if ($v['maxcacheage'] !== '' && (!is_numericint($v['maxcacheage']) || (int) $v['maxcacheage'] < 1)) {
            $this->refuse('The max cache age must be an integer and greater than 0 (or empty for the default).');
        }
        if ($v['ttl'] !== '' && !is_numericint($v['ttl'])) {
            $this->refuse('The TTL must be an integer.');
        }
        if ($v['updateurl'] !== '' && !is_URL($v['updateurl'], true)) {
            $this->refuse('The Update URL is not valid.');
        }

        $row = [];
        if ($mode !== 'default') {
            $row['check_ip_mode'] = $mode;
        }
        $row['type'] = $type;
        $row['username'] = $v['username'] === 'none' ? '' : $v['username'];
        if ($stored) {
            $row['password'] = $source['password'];
        } else {
            $row['password'] = $custom && $v['username'] === '' ? '' : base64_encode($password);
        }
        $row['host'] = (($type === 'name.com' || $type === 'name.com-v6') && $v['host'] === '@') ? '' : $v['host'];
        $row['domainname'] = $v['domainname'];
        $row['mx'] = $v['mx'];
        foreach (['wildcard', 'proxied', 'verboselog', 'curl_ipresolve_v4', 'curl_ssl_verifypeer',
            'curl_proxy'] as $key) {
            $row[$key] = !empty($entry[$key]);
        }
        # pfSense stores "enable" only for clients that are on.
        if (!empty($entry['enabled'])) {
            $row['enable'] = true;
        }
        $ipv6 = preg_match('/.+-v6/', $type);
        $row['interface'] = $ipv6 && is_stf_interface($v['interface']) ? "{$v['interface']}_stf" : $v['interface'];
        foreach (['zoneid', 'ttl', 'maxcacheage', 'updateurl', 'descr'] as $key) {
            $row[$key] = $v[$key];
        }
        $row['resultmatch'] = trim($resultmatch, "\t\n\r");
        if ($type === 'custom-v6' && !$row['curl_ipresolve_v4'] && is_stf_interface($v['requestif'])) {
            $row['requestif'] = "{$v['requestif']}_stf";
        } else {
            $row['requestif'] = $custom ? $v['requestif'] : $v['interface'];
        }
        # A cached address of another interface would hide that the record needs an update.
        $row['force'] = !empty($entry['force']) || $current === null ||
            $row['interface'] !== ($current['interface'] ?? null);

        if ($current !== null) {
            config_set_path(self::PATHS['client'] . "/{$index}", $row);
        } else {
            config_set_path(self::PATHS['client'] . '/', $row);
            $index = count(config_get_path(self::PATHS['client'], [])) - 1;
        }
        $count = count(config_get_path(self::PATHS['client'], []));
        for ($i = 0; $i < $count; $i++) {
            config_set_path(self::PATHS['client'] . "/{$i}/id", $i);
        }
        $row['id'] = $index;
        pfoui_write_config('Dynamic DNS client configured.');
        services_dyndns_configure_client($row);
    }

    private function check_host(string $type, string $host, string $domain): void {
        $allow_wildcard = false;
        if ((in_array($type, self::APEX, true) && ($host === '@.' || $host === '@')) ||
            (in_array($type, self::WILDCARD, true) && ($host === '*.' || $host === '*'))) {
            $check = $domain;
        } elseif (in_array($type, self::HOST_PLUS_DOMAIN, true)) {
            $check = $host === '@' ? $domain : "{$host}.{$domain}";
            $allow_wildcard = true;
        } else {
            $check = $host;
            $allow_wildcard = $type === 'route53' || $type === 'route53-v6';
        }
        if (!is_domain($check, $allow_wildcard)) {
            $this->refuse('The hostname contains invalid characters.');
        }
    }

    private function save_rfc2136(int $index, ?array $current, array $entry): void {
        $source = $current;
        if ($current === null && isset($entry['copy_of']) && is_int($entry['copy_of'])) {
            $source = config_get_path(self::PATHS['rfc2136'] . "/{$entry['copy_of']}");
        }

        $v = [];
        foreach (['host', 'zone', 'ttl', 'keyname', 'keyalgorithm', 'keydata', 'server', 'interface',
            'updatesource', 'updatesourcefamily', 'recordtype', 'descr'] as $key) {
            $v[$key] = $this->text($entry, $key);
        }
        $keydata = $v['keydata'] !== '' ? $v['keydata'] : (string) ($source['keydata'] ?? '');

        $this->need($v['host'], 'Hostname');
        $this->need($v['ttl'], 'TTL');
        $this->need($v['keyname'], 'Key name');
        $this->need($keydata, 'Key');
        if (!is_domain($v['host'])) {
            $this->refuse('The DNS update host name contains invalid characters.');
        }
        if ($v['zone'] !== '' && !is_domain($v['zone'])) {
            $this->refuse('The DNS zone name contains invalid characters.');
        }
        if (!is_numericint($v['ttl'])) {
            $this->refuse('The DNS update TTL must be an integer.');
        }
        if (!is_domain($v['keyname'])) {
            $this->refuse('The DNS update key name contains invalid characters.');
        }
        if (!in_array($v['keyalgorithm'], self::ALGORITHMS, true)) {
            $this->refuse('The DNS update key algorithm is invalid.');
        }
        # The key and the server end up in the files nsupdate reads, so nothing else may get into them.
        if ($v['keydata'] !== '' && !preg_match('/^[A-Za-z0-9+\/]+={0,2}$/D', $v['keydata'])) {
            $this->refuse('The key must be a base64 TSIG secret.');
        }
        if ($v['server'] !== '' && !is_ipaddr($v['server']) && !is_domain($v['server'])) {
            $this->refuse('The server must be an IP address or a host name.');
        }
        if (!isset($this->interface_choices()[$v['interface']])) {
            $this->refuse('Unknown interface.');
        }
        if (!array_key_exists($v['updatesource'], $this->source_choices())) {
            $this->refuse('Unknown update source.');
        }
        if (!in_array($v['updatesourcefamily'], ['', 'inet', 'inet6'], true)) {
            $this->refuse('Unknown update source family.');
        }
        if (!in_array($v['recordtype'], ['A', 'AAAA', 'both'], true)) {
            $this->refuse('Unknown record type.');
        }

        $row = ['enable' => !empty($entry['enabled'])] + $v;
        $row['keydata'] = $keydata;
        $row['usetcp'] = !empty($entry['usetcp']);
        $row['usepublicip'] = !empty($entry['usepublicip']);

        # pfSense reads these flags with isset(), so one that is off is left out, not stored as false.
        $row = array_filter($row, fn($value) => $value !== false);
        config_set_path(self::PATHS['rfc2136'] . ($current !== null ? "/{$index}" : '/'), $row);
        pfoui_write_config('New/Edited RFC2136 dnsupdate entry was posted.');
        if (!empty($entry['force'])) {
            services_dnsupdate_process('', $row['host'], true);
        } else {
            services_dnsupdate_process();
        }
    }

    private function save_checkip(int $index, ?array $current, array $entry): void {
        $v = [];
        foreach (['name', 'url', 'username', 'descr'] as $key) {
            $v[$key] = $this->text($entry, $key);
        }
        $password = $entry['password'] ?? '';
        if (!is_string($password)) {
            $this->refuse('The password is not valid.');
        }
        $this->need($v['name'], 'Name');
        $this->need($v['url'], 'URL');
        if (!is_validaliasname($v['name'])) {
            $this->refuse('The Check IP Service name contains invalid characters.');
        }
        if (!is_URL($v['url'], true)) {
            $this->refuse('The Check IP Service URL is not valid.');
        }
        if ($password === '' && $v['username'] !== '') {
            $password = (string) ($current['password'] ?? '');
        }

        $row = [
            'enable' => !empty($entry['enabled']),
            'name' => $v['name'],
            'url' => $v['url'],
            'username' => $v['username'],
            'password' => $password,
            'verifysslpeer' => !empty($entry['verifysslpeer']),
            'curl_proxy' => !empty($entry['curl_proxy']),
            'descr' => $v['descr'],
        ];
        $row = array_filter($row, fn($value) => $value !== false);
        config_set_path(self::PATHS['checkip'] . ($current !== null ? "/{$index}" : '/'), $row);
        pfoui_write_config('New/Edited Check IP Services entry was posted.');
    }

    private function toggle_builtin(): void {
        if (config_path_enabled('checkipservices', 'disable_factory_default')) {
            config_del_path('checkipservices/disable_factory_default');
            pfoui_write_config('Enabled the default check IP service.');
        } else {
            config_set_path('checkipservices/disable_factory_default', true);
            pfoui_write_config('Disabled the default check IP service.');
        }
    }

    private function change(string $kind, string $action, int $index, array $current): void {
        $path = self::PATHS[$kind] . "/{$index}";
        $labels = ['client' => 'Dynamic DNS client', 'rfc2136' => 'RFC 2136 client', 'checkip' => 'Check IP service'];
        $label = $labels[$kind];

        if ($action === 'force') {
            $this->force($kind, $current);
            return;
        }

        if ($action === 'delete') {
            if ($kind === 'client') {
                $cache = $this->client_cache($current);
                unlink_if_exists("{$cache}.cache");
                unlink_if_exists("{$cache}_v6.cache");
            }
            config_del_path($path);
            pfoui_write_config("{$label} deleted.");
        } elseif (config_path_enabled($path)) {
            config_del_path("{$path}/enable");
            pfoui_write_config("{$label} disabled.");
        } else {
            config_set_path("{$path}/enable", true);
            pfoui_write_config("{$label} enabled.");
        }

        if ($kind === 'client') {
            services_dyndns_configure();
        }
    }

    private function force(string $kind, array $current): void {
        if ($kind === 'checkip') {
            $this->refuse('A check IP service has nothing to update.');
        }
        if (!self::on($current, 'enable')) {
            $this->refuse('Enable the client before updating it.');
        }
        if ($kind === 'rfc2136') {
            services_dnsupdate_process('', $current['host'], true);
            return;
        }
        # The flags are presence elements in the configuration; pfSense's updater wants booleans.
        foreach (['wildcard', 'proxied', 'verboselog', 'curl_ipresolve_v4', 'curl_ssl_verifypeer',
            'curl_proxy'] as $key) {
            $current[$key] = self::on($current, $key);
        }
        $current['force'] = true;
        services_dyndns_configure_client($current);
    }
}
