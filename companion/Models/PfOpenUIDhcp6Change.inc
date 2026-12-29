<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\IntegerField;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\NotFoundError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: one change on the DHCPv6 Server, DHCPv6 Relay, Router Advertisement or DHCPv6 Leases page, with the
 * checks those pages make. Every change is applied at once.
 */
class PfOpenUIDhcp6Change extends Model {
    public StringField $action;
    public StringField $interface;
    public IntegerField $index;
    public StringField $target;
    public ObjectField $values;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->action = new StringField(required: true, choices: [
            'save_server', 'save_pool', 'delete_pool', 'save_mapping', 'delete_mapping', 'save_ra', 'save_relay',
            'save_kea', 'delete_lease', 'delete_prefix', 'clear_leases',
        ]);
        $this->interface = new StringField(default: '', allow_empty: true);
        $this->index = new IntegerField(default: -1, minimum: -1, maximum: 100000);
        $this->target = new StringField(
            default: '',
            allow_empty: true,
            help_text: 'What the index is expected to point at (DUID or first address), or the lease to delete.',
        );
        $this->values = new ObjectField(default: [], write_only: true, sensitive: true, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        PfOpenUIDhcp6::load_includes();
        set_time_limit(0);
        # pfSense's own functions record who made the change.
        $_SESSION['Username'] = $this->client->username;

        $values = is_array($this->values->value) ? $this->values->value : [];
        $this->check_text($values);

        $action = $this->action->value;
        if (in_array($action, ['delete_lease', 'delete_prefix', 'clear_leases'])) {
            $this->change_leases($action);
        } elseif ($action === 'save_relay') {
            $this->save_relay($values);
        } elseif ($action === 'save_kea') {
            $this->save_kea($values);
        } else {
            $if = $this->interface->value;
            if (!isset(get_configured_interface_with_descr()[$if])) {
                $this->refuse(['Unknown interface.']);
            }
            match ($action) {
                'save_server' => $this->save_scope($if, $values, false),
                'save_pool' => $this->save_scope($if, $values, true),
                'delete_pool' => $this->delete_pool($if),
                'save_mapping' => $this->save_mapping($if, $values),
                'delete_mapping' => $this->delete_mapping($if),
                'save_ra' => $this->save_ra($if, $values),
            };
        }
    }

    private function refuse(array $errors): never {
        throw new ValidationError(message: implode(' ', $errors), response_id: 'PFOPENUI_DHCP6_REFUSED');
    }

    /** Values end up in generated configuration files: no control characters, and no quotes where they are quoted. */
    private function check_text(mixed $value, string $key = ''): void {
        if (is_array($value)) {
            foreach ($value as $name => $item) {
                $this->check_text($item, is_string($name) ? $name : $key);
            }
        } elseif (is_string($value) && $key !== 'custom_kea_config') {
            if (preg_match('/[\x00-\x1f\x7f]/', $value)) {
                $this->refuse(["The field {$key} contains control characters."]);
            }
            if (in_array($key, ['filename', 'rootpath', 'tftp', 'ldap', 'bootfile_url', 'domainsearchlist',
                'radomainsearchlist']) && str_contains($value, '"')) {
                $this->refuse(["The field {$key} cannot contain quotes."]);
            }
        }
    }

    /** Given values laid over the stored ones, with the stored type of each, so a partial change stays partial. */
    private function merge(array $current, array $values): array {
        foreach ($current as $key => $old) {
            if (!array_key_exists($key, $values)) {
                continue;
            }
            $new = $values[$key];
            if (is_bool($old)) {
                $current[$key] = ($new === true);
            } elseif (is_array($old)) {
                if (!is_array($new)) {
                    $this->refuse(["The field {$key} must be a list."]);
                }
                $current[$key] = array_values($new);
            } else {
                if (is_array($new)) {
                    $this->refuse(["The field {$key} must be a single value."]);
                }
                $current[$key] = trim((string) $new);
            }
        }
        return $current;
    }

    private function ipv6_list(array $list, int $max, string $message, array &$errors): array {
        $list = array_values(array_filter($list, fn($item) => $item !== ''));
        foreach ($list as $item) {
            if (!is_string($item) || !is_ipaddrv6($item)) {
                $errors[] = $message;
                break;
            }
        }
        if (count($list) > $max) {
            $errors[] = "No more than {$max} servers can be given.";
        }
        return $list;
    }

    private function domain_list(string $list): bool {
        foreach (preg_split('/[ ;]+/', $list, -1, PREG_SPLIT_NO_EMPTY) as $domain) {
            if (!is_domain($domain)) {
                return false;
            }
        }
        return true;
    }

    private static function put_flag(array &$conf, string $key, bool $on): void {
        if ($on) {
            $conf[$key] = true;
        } else {
            unset($conf[$key]);
        }
    }

    private static function put_list(array &$conf, string $key, array $list): void {
        unset($conf[$key]);
        if ($list) {
            $conf[$key] = $list;
        }
    }

    private function pool_path(string $if, int $index, bool $check_target): string {
        $path = "dhcpdv6/{$if}/pool/{$index}";
        $pool = $index >= 0 ? config_get_path($path) : null;
        if (!is_array($pool) || ($check_target && array_get_path($pool, 'range/from', '') !== $this->target->value)) {
            throw new NotFoundError(message: 'That pool is no longer there. Reload the page.', response_id: 'PFOPENUI_DHCP6_NO_POOL');
        }
        return $path;
    }

    private function apply_server(): void {
        mark_subsystem_dirty('dhcpd6');
        if (dhcp6_apply_changes() != 0) {
            throw new ValidationError(message: 'Saved, but the DHCPv6 services could not be restarted.', response_id: 'PFOPENUI_DHCP6_APPLY_FAILED');
        }
    }

    private function save_scope(string $if, array $values, bool $pool): void {
        $index = $this->index->value;
        $new = $pool && $index < 0;
        if ($new && !dhcp_is_backend('kea')) {
            $this->refuse(['Additional pools need the Kea backend.']);
        }
        if ($pool && empty(config_get_path("dhcpdv6/{$if}"))) {
            $this->refuse(['Save the server settings of this interface first.']);
        }
        $path = $pool ? ($new ? '' : $this->pool_path($if, $index, true)) : "dhcpdv6/{$if}";
        $conf = $new ? [] : config_get_path($path, []);
        $conf = is_array($conf) ? $conf : [];

        $current = PfOpenUIDhcp6::settings($conf, $pool);
        $current['ddnsdomainkey'] = '';
        $s = $this->merge($current, $values);
        if ($s['ddnsdomainkey'] === '') {
            $s['ddnsdomainkey'] = (string) ($conf['ddnsdomainkey'] ?? '');
        }

        $errors = [];
        if ($s['pdprefix'] !== '') {
            if (!is_ipaddrv6($s['pdprefix'])) {
                $errors[] = 'Delegated prefix must be a valid IPv6 prefix.';
            }
            if (!is_numericint($s['pdprefixlen']) || $s['pdprefixlen'] < 48 || $s['pdprefixlen'] > 64) {
                $errors[] = 'Delegated Prefix Length is not an integer in the required range.';
            }
            if (!is_numericint($s['pddellen']) || $s['pddellen'] < 48 || $s['pddellen'] > 128) {
                $errors[] = 'Delegated Length is not an integer in the required range.';
            }
            if ((int) $s['pddellen'] < (int) $s['pdprefixlen']) {
                $errors[] = 'Delegated length must be greater than or equal to the prefix length.';
            }
        }
        $enable = !$pool && $s['enable'];
        if (($enable || $pool) && ($s['range_from'] === '' || $s['range_to'] === '') &&
            config_get_path("dhcpdv6/{$if}/ramode") != 'stateless_dhcp') {
            $errors[] = 'A valid range must be specified for any Router Advertisement mode except "Stateless DHCP."';
        }

        $track = config_get_path("interfaces/{$if}/ipaddrv6") == 'track6';
        $subnet_ip = $track ? '::' : get_interface_ipv6($if);
        $subnet_bits = $track ? 64 : get_interface_subnetv6($if);

        if (!$pool) {
            $from = $s['prefixrange_from'];
            $to = $s['prefixrange_to'];
            if (($from !== '' && !is_ipaddrv6($from)) || ($to !== '' && !is_ipaddrv6($to))) {
                $errors[] = 'A valid prefix range must be specified.';
            } elseif ($from !== '' && $to !== '' && $s['prefixrange_length'] !== '') {
                if (!in_array($s['prefixrange_length'], ['48', '52', '56', '59', '60', '61', '62', '63', '64'])) {
                    $errors[] = 'Invalid prefix delegation size.';
                } else {
                    foreach (['From' => $from, 'To' => $to] as $label => $address) {
                        $netmask = text_to_compressed_ip6(\Net_IPv6::getNetmask($address, $s['prefixrange_length']));
                        if ($netmask != text_to_compressed_ip6(strtolower($address))) {
                            $errors[] = "Prefix Delegation {$label} address is not a valid IPv6 Netmask for {$netmask}/{$s['prefixrange_length']}";
                        }
                    }
                }
            }
        }

        $range_ok = true;
        foreach ([$s['range_from'], $s['range_to']] as $address) {
            if ($address === '') {
                continue;
            }
            if (!is_ipaddrv6($address)) {
                $errors[] = 'A valid range must be specified.';
                $range_ok = false;
            } elseif ($track && !\Net_IPv6::isInNetmask($address, '::', $subnet_bits)) {
                $errors[] = "The prefix (upper {$subnet_bits} bits) must be zero. Use the form " . dhcpv6_pd_str_help($subnet_bits);
                $range_ok = false;
            }
        }
        if (($s['range_from'] === '') !== ($s['range_to'] === '')) {
            $errors[] = 'Range From and Range To must both be entered.';
        }

        $dns = $this->ipv6_list($s['dnsserver'], 4, 'A valid IPv6 address must be specified for each of the DNS servers.', $errors);
        $ntp = $this->ipv6_list($s['ntpserver'], 4, 'A valid IPv6 address must be specified for the NTP servers.', $errors);
        $policies = ['default', 'enable', 'disable'];
        if (!$pool && !in_array($s['dnsregpolicy'], $policies)) {
            $errors[] = 'Invalid DNS Registration Policy.';
        }
        if (!$pool && !in_array($s['earlydnsregpolicy'], $policies)) {
            $errors[] = 'Invalid Early DNS Registration Policy.';
        }
        if ($s['defaultleasetime'] !== '' && (!is_numericint($s['defaultleasetime']) || $s['defaultleasetime'] < 60)) {
            $errors[] = 'The default lease time must be at least 60 seconds.';
        }
        if ($s['maxleasetime'] !== '' && (!is_numericint($s['maxleasetime']) || $s['maxleasetime'] < 60 ||
            (int) $s['maxleasetime'] < (int) $s['defaultleasetime'])) {
            $errors[] = 'The maximum lease time must be at least 60 seconds, and the same value or greater than the default lease time.';
        }
        if ($s['ddnsupdate']) {
            if (!is_domain($s['ddnsdomain'])) {
                $errors[] = 'A valid domain name must be specified for the dynamic DNS registration.';
            }
            if (!is_ipaddr($s['ddnsdomainprimary'])) {
                $errors[] = 'A valid primary domain name server IP address must be specified for the dynamic domain name.';
            }
            if ($s['ddnsdomainsecondary'] !== '' && !is_ipaddr($s['ddnsdomainsecondary'])) {
                $errors[] = 'A valid secondary domain name server IP address must be specified for the dynamic domain name.';
            }
            if ($s['ddnsdomainkeyname'] === '' || $s['ddnsdomainkeyalgorithm'] === '' || $s['ddnsdomainkey'] === '') {
                $errors[] = 'A valid domain key name, algorithm and secret must be specified.';
            }
        }
        if ($s['ddnsdomainkeyname'] !== '' && preg_match('/[^A-Za-z0-9\.\-\_]/', $s['ddnsdomainkeyname'])) {
            $errors[] = "The domain key name may only contain the characters a-z, A-Z, 0-9, '-', '_' and '.'";
        }
        if ($s['ddnsdomainkeyalgorithm'] !== '' && !in_array($s['ddnsdomainkeyalgorithm'],
            ['hmac-md5', 'hmac-sha1', 'hmac-sha224', 'hmac-sha256', 'hmac-sha384', 'hmac-sha512'])) {
            $errors[] = 'Invalid key algorithm.';
        }
        if ($s['ddnsdomainkey'] !== '' && !base64_decode($s['ddnsdomainkey'], true)) {
            $errors[] = 'The domain key secret must be a Base64 encoded value.';
        }
        if (!in_array($s['ddnsclientupdates'], ['', 'allow', 'deny', 'ignore'])) {
            $errors[] = 'Invalid DDNS client update setting.';
        }
        if ($s['domain'] !== '' && !is_domain($s['domain'])) {
            $errors[] = 'A valid domain name must be specified for the DNS domain.';
        }
        if (!$this->domain_list($s['domainsearchlist'])) {
            $errors[] = 'A valid domain search list must be specified.';
        }
        if ($s['tftp'] !== '' && !is_ipaddr($s['tftp']) && !is_domain($s['tftp']) && !is_URL($s['tftp'])) {
            $errors[] = 'A valid IPv6 address or hostname must be specified for the TFTP server.';
        }
        if ($s['ldap'] !== '' && !is_URL($s['ldap'])) {
            $errors[] = 'A valid URI must be specified for the LDAP server.';
        }
        if ($s['bootfile_url'] !== '' && !is_URL($s['bootfile_url'])) {
            $errors[] = 'A valid URL must be specified for the network bootfile.';
        }
        $options = [];
        foreach ($s['numberoptions'] as $option) {
            $number = (string) ($option['number'] ?? '');
            if (!ctype_digit($number) || $number > 65535) {
                $errors[] = 'Every additional option needs a number.';
                break;
            }
            $options['item'][] = ['number' => $number, 'value' => base64_encode((string) ($option['value'] ?? ''))];
        }

        if ($range_ok) {
            foreach (config_get_path('virtualip/vip', []) as $vip) {
                if ($vip['interface'] == $if && is_ipaddrv6($vip['subnet']) && $s['range_from'] !== '' &&
                    is_inrange_v6($vip['subnet'], $s['range_from'], $s['range_to'])) {
                    $errors[] = "The subnet range cannot overlap with virtual IPv6 address {$vip['subnet']}.";
                }
            }
        }
        if ($enable && !$track && (!is_ipaddrv6(config_get_path("interfaces/{$if}/ipaddrv6")) ||
            is_linklocal(config_get_path("interfaces/{$if}/ipaddrv6")))) {
            $errors[] = 'The DHCPv6 server needs a static IPv6 address or Track Interface on the interface.';
        }
        if ($enable && PfOpenUIDhcp6::relay_blocks_server()) {
            $errors[] = 'The DHCPv6 relay must be disabled before enabling the DHCPv6 server.';
        }
        if ($s['custom_kea_config'] !== '' && dhcp_is_backend('kea')) {
            if (!is_array(json_decode($s['custom_kea_config'], true))) {
                $errors[] = 'Custom configuration is not a well formed JSON object.';
            }
        }

        if (!$errors && $s['range_from'] !== '' && $s['range_to'] !== '') {
            $from = $s['range_from'];
            $to = $s['range_to'];
            if (is_ipaddrv6($subnet_ip)) {
                $start = gen_subnetv6($subnet_ip, $subnet_bits);
                $end = gen_subnetv6_max($subnet_ip, $subnet_bits);
                if (!is_inrange_v6($from, $start, $end) || !is_inrange_v6($to, $start, $end)) {
                    $errors[] = 'The specified range lies outside of the current subnet.';
                }
            }
            if ($pool) {
                $first = config_get_path("dhcpdv6/{$if}/range/from");
                $last = config_get_path("dhcpdv6/{$if}/range/to");
                if ($first && (is_inrange_v6($from, $first, $last) || is_inrange_v6($to, $first, $last))) {
                    $errors[] = 'The specified range must not be within the primary DHCPv6 address pool for this interface.';
                }
            }
            foreach (config_get_path("dhcpdv6/{$if}/pool", []) as $other => $p) {
                if ($pool && $other == $index) {
                    continue;
                }
                if (!empty($p['range']['from']) && (is_inrange_v6($from, $p['range']['from'], $p['range']['to']) ||
                    is_inrange_v6($to, $p['range']['from'], $p['range']['to']))) {
                    $errors[] = 'The specified range must not be within the range configured on another DHCPv6 pool for this interface.';
                    break;
                }
            }
            if (inet_pton($from) > inet_pton($to)) {
                $errors[] = 'The range is invalid (first element higher than second element).';
            }
            foreach (config_get_path("dhcpdv6/{$if}/staticmap", []) as $map) {
                if (!empty($map['ipaddrv6']) && inet_pton($map['ipaddrv6']) > inet_pton($from) &&
                    inet_pton($map['ipaddrv6']) < inet_pton($to)) {
                    $errors[] = 'The DHCP range cannot overlap any static DHCP mappings.';
                    break;
                }
            }
        }
        if ($errors) {
            $this->refuse($errors);
        }

        # What the form does not know about (static mappings, pools, router advertisement) stays.
        foreach (['pdprefix', 'pdprefixlen', 'pddellen'] as $key) {
            unset($conf[$key]);
        }
        if ($s['pdprefix'] !== '') {
            $conf['pdprefix'] = $s['pdprefix'];
            $conf['pdprefixlen'] = (int) $s['pdprefixlen'];
            $conf['pddellen'] = (int) $s['pddellen'];
        }
        if ($pool) {
            $conf['descr'] = $s['descr'];
        } else {
            self::put_flag($conf, 'enable', $s['enable']);
            $conf['dnsregpolicy'] = $s['dnsregpolicy'];
            $conf['earlydnsregpolicy'] = $s['earlydnsregpolicy'];
            $conf['prefixrange'] = [
                'from' => $s['prefixrange_from'],
                'to' => $s['prefixrange_to'],
                'prefixlength' => $s['prefixrange_length'],
            ];
            $conf['dhcp6c-dns'] = $s['dhcp6c_dns'] ? 'enabled' : 'disabled';
            $conf['dhcpv6leaseinlocaltime'] = $s['dhcpv6leaseinlocaltime'] ? 'yes' : '';
        }
        if (in_array($s['denyunknown'], ['enabled', 'class'])) {
            $conf['denyunknown'] = $s['denyunknown'];
        } else {
            unset($conf['denyunknown']);
        }
        $conf['range'] = ['from' => $s['range_from'], 'to' => $s['range_to']];
        foreach (['defaultleasetime', 'maxleasetime', 'domain', 'domainsearchlist', 'ddnsdomain', 'ddnsdomainprimary',
            'ddnsdomainsecondary', 'ddnsdomainkeyname', 'ddnsdomainkeyalgorithm', 'ddnsdomainkey',
            'ddnsclientupdates', 'tftp', 'ldap', 'bootfile_url'] as $key) {
            $conf[$key] = $s[$key];
        }
        foreach (['ddnsupdate', 'ddnsforcehostname', 'ddnsreverse', 'netboot'] as $key) {
            self::put_flag($conf, $key, $s[$key]);
        }
        self::put_list($conf, 'dnsserver', $dns);
        self::put_list($conf, 'ntpserver', $ntp);
        $conf['numberoptions'] = $options;
        if (dhcp_is_backend('kea')) {
            $conf['custom_kea_config'] = base64_encode($s['custom_kea_config']);
        }

        config_set_path($new ? "dhcpdv6/{$if}/pool/" : $path, $conf);
        pfoui_checked_write(fn () => $this->write_config('DHCPv6 Server settings saved'));
        $this->apply_server();
    }

    private function delete_pool(string $if): void {
        config_del_path($this->pool_path($if, $this->index->value, true));
        pfoui_checked_write(fn () => $this->write_config('DHCPv6 Server pool deleted'));
        $this->apply_server();
    }

    private function stored_mapping(string $if): array {
        $index = $this->index->value;
        $map = config_get_path("dhcpdv6/{$if}/staticmap/{$index}");
        if (!is_array($map) || (string) ($map['duid'] ?? '') !== $this->target->value) {
            throw new NotFoundError(message: 'That static mapping is no longer there. Reload the page.', response_id: 'PFOPENUI_DHCP6_NO_MAPPING');
        }
        return $map;
    }

    private function forget_kea_lease(string $if, array $map): void {
        if (!dhcp_is_backend('kea')) {
            return;
        }
        if (is_ipaddrv6($map['ipaddrv6'] ?? '')) {
            system_del_kea6lease($map['ipaddrv6']);
        } elseif (!empty($map['duid'])) {
            system_del_kea6lease($map['duid'], 'IA_NA', get_keasubnetid_from_interface($if, AF_INET6));
        }
    }

    private function apply_mappings(string $if): void {
        if (config_path_enabled("dhcpdv6/{$if}")) {
            if (config_path_enabled('dnsmasq') && config_path_enabled('dnsmasq', 'regdhcpstatic')) {
                mark_subsystem_dirty('hosts');
            }
            if (config_path_enabled('unbound') && config_path_enabled('unbound', 'regdhcpstatic')) {
                mark_subsystem_dirty('unbound');
            }
            $this->apply_server();
        }
    }

    private function save_mapping(string $if, array $values): void {
        $index = $this->index->value;
        $old = $index >= 0 ? $this->stored_mapping($if) : [];
        $s = $this->merge(PfOpenUIDhcp6::mapping($old), $values);

        $errors = [];
        if (!preg_match('/^([0-9a-fA-F]{1,2}[:-])+[0-9a-fA-F]{1,2}$/', $s['duid'])) {
            $errors[] = 'A valid DUID must be specified.';
        }
        $s['duid'] = str_replace('-', ':', $s['duid']);
        if ($s['hostname'] !== '') {
            if (str_ends_with($s['hostname'], '-')) {
                $errors[] = 'The hostname cannot end with a hyphen according to RFC952';
            }
            if (!is_hostname($s['hostname'])) {
                $errors[] = "The hostname can only contain the characters A-Z, 0-9 and '-'.";
            } elseif (!is_unqualified_hostname($s['hostname'])) {
                $errors[] = 'A valid hostname is specified, but the domain name part should be omitted';
            }
        }
        if (!in_array($s['earlydnsregpolicy'], ['default', 'enable', 'disable'])) {
            $errors[] = 'Invalid Early DNS Registration Policy.';
        }
        if ($s['ipaddrv6'] !== '' && !is_ipaddrv6($s['ipaddrv6'])) {
            $errors[] = 'A valid IPv6 address must be specified.';
        }
        if (dhcp_is_backend('kea') && $s['pdprefix'] !== '') {
            $parts = explode('/', $s['pdprefix']);
            if (count($parts) != 2 || !is_ipaddrv6($parts[0]) || !is_numericint($parts[1]) || $parts[1] > 128) {
                $errors[] = 'A valid delegated prefix must be specified.';
            }
        }
        if (dhcp_is_backend('kea') && $s['custom_kea_config'] !== '' &&
            !is_array(json_decode($s['custom_kea_config'], true))) {
            $errors[] = 'Custom configuration is not a well formed JSON object.';
        }
        foreach (config_get_path("dhcpdv6/{$if}/staticmap", []) as $other => $map) {
            if ($index >= 0 && $other == $index) {
                continue;
            }
            if ((!empty($map['hostname']) && $map['hostname'] == $s['hostname']) || $map['duid'] == $s['duid']) {
                $errors[] = 'This Hostname, IP or DUID already exists.';
                break;
            }
        }
        if ($errors) {
            $this->refuse($errors);
        }

        $entry = [];
        foreach (['duid', 'ipaddrv6', 'hostname', 'descr', 'earlydnsregpolicy', 'filename', 'rootpath'] as $key) {
            $entry[$key] = $s[$key];
        }
        if (dhcp_is_backend('kea')) {
            if ($s['pdprefix'] !== '') {
                $entry['pdprefix'] = text_to_compressed_ip6($s['pdprefix']);
            }
            $entry['custom_kea_config'] = base64_encode($s['custom_kea_config']);
        }

        config_set_path($index >= 0 ? "dhcpdv6/{$if}/staticmap/{$index}" : "dhcpdv6/{$if}/staticmap/", $entry);
        $maps = config_get_path("dhcpdv6/{$if}/staticmap", []);
        usort($maps, fn($a, $b) => ipcmp($a['ipaddrv6'], $b['ipaddrv6']));
        config_set_path("dhcpdv6/{$if}/staticmap", $maps);
        pfoui_checked_write(fn () => $this->write_config('DHCPv6 server static maps saved'));

        if ($old && $old['duid'] != $entry['duid']) {
            $this->forget_kea_lease($if, $old);
        }
        $this->apply_mappings($if);
    }

    private function delete_mapping(string $if): void {
        $map = $this->stored_mapping($if);
        config_del_path("dhcpdv6/{$if}/staticmap/{$this->index->value}");
        pfoui_checked_write(fn () => $this->write_config('DHCPv6 server static map deleted'));
        $this->forget_kea_lease($if, $map);
        $this->apply_mappings($if);
    }

    private function save_ra(string $if, array $values): void {
        $conf = config_get_path("dhcpdv6/{$if}", []);
        $conf = is_array($conf) ? $conf : [];
        $s = $this->merge(PfOpenUIDhcp6::ra($conf), $values);

        $errors = [];
        if (!in_array($s['ramode'], ['disabled', 'router', 'unmanaged', 'managed', 'assist', 'stateless_dhcp'])) {
            $errors[] = 'Invalid router mode.';
        }
        if (!in_array($s['rapriority'], ['low', 'medium', 'high'])) {
            $errors[] = 'Invalid router priority.';
        }
        if (config_get_path("interfaces/{$if}/ipaddrv6", 'none') == 'none' && $s['ramode'] != 'disabled') {
            $errors[] = 'Router Advertisements can only be enabled on interfaces configured with static IPv6 or Track Interface.';
        }
        $ra_interfaces = array_merge(['', 'interface'], array_column(PfOpenUIDhcp6::ra_interfaces($if), 'id'));
        if (!in_array($s['rainterface'], $ra_interfaces)) {
            $errors[] = 'Invalid RA interface.';
        }

        $subnets = [];
        foreach ($s['subnets'] as $subnet) {
            $subnet = trim((string) $subnet);
            if ($subnet === '') {
                continue;
            }
            if (is_alias($subnet)) {
                $subnets[] = $subnet;
                continue;
            }
            [$address, $bits] = array_pad(explode('/', $subnet, 2), 2, '128');
            if (!is_ipaddrv6($address) || !is_numericint($bits) || $bits > 128) {
                $errors[] = "An invalid subnet or alias was specified. [{$address}/{$bits}]";
            }
            $subnets[] = "{$address}/{$bits}";
        }
        $dns = $this->ipv6_list($s['radnsserver'], 4, 'A valid IPv6 address must be specified for each of the DNS servers.', $errors);
        if (!$this->domain_list($s['radomainsearchlist'])) {
            $errors[] = 'A valid domain search list must be specified.';
        }
        foreach (['ravalidlifetime' => 'Valid lifetime', 'rapreferredlifetime' => 'Default preferred lifetime',
            'raminrtradvinterval' => 'Minimum advertisement interval',
            'ramaxrtradvinterval' => 'Maximum advertisement interval', 'raadvdefaultlifetime' => 'Router lifetime',
            'pref64_lifetime' => 'NAT64 Prefix Lifetime'] as $key => $label) {
            if ($s[$key] !== '' && !is_numericint($s[$key])) {
                $errors[] = "{$label} must be an integer.";
            }
        }
        $valid = (int) $s['ravalidlifetime'];
        $preferred = (int) $s['rapreferredlifetime'];
        $minimum = (int) $s['raminrtradvinterval'];
        $maximum = (int) $s['ramaxrtradvinterval'];
        if ($s['ravalidlifetime'] !== '' && $valid < 7200) {
            $errors[] = 'A valid lifetime below 2 hours will be ignored by clients (RFC 4862 Section 5.5.3 point e)';
        }
        if ($s['raminrtradvinterval'] !== '') {
            if ($minimum < 3) {
                $errors[] = 'Minimum advertisement interval must be no less than 3.';
            }
            if ($maximum && $minimum > 0.75 * $maximum) {
                $errors[] = 'Minimum advertisement interval must be no greater than 0.75 * Maximum advertisement interval';
            }
        }
        if ($s['ramaxrtradvinterval'] !== '' && ($maximum < 4 || $maximum > 1800)) {
            $errors[] = 'Maximum advertisement interval must be no less than 4 and no greater than 1800.';
        }
        if ((int) $s['raadvdefaultlifetime'] > 9000) {
            $errors[] = 'Router lifetime must be an integer between 0 and 9000.';
        }
        if (($valid && $preferred && $valid < $preferred) || ($valid && !$preferred && $valid < 14400) ||
            (!$valid && $preferred > 86400)) {
            $errors[] = 'Default valid lifetime must be greater than Default preferred lifetime.';
        }
        if ($s['pref64_prefix'] !== '' && !validate_nat64_prefix($s['pref64_prefix'])) {
            $errors[] = 'The NAT64 prefix is invalid.';
        }
        if ($s['pref64_lifetime'] !== '' && ((int) $s['pref64_lifetime'] < 1 || (int) $s['pref64_lifetime'] > 65528)) {
            $errors[] = 'NAT64 Prefix Lifetime must be from 1 to 65528.';
        }
        if ($errors) {
            $this->refuse($errors);
        }

        foreach (['ramode', 'rapriority', 'rainterface', 'ravalidlifetime', 'rapreferredlifetime',
            'raminrtradvinterval', 'ramaxrtradvinterval', 'raadvdefaultlifetime', 'radomainsearchlist'] as $key) {
            $conf[$key] = $s[$key];
        }
        unset($conf['pref64']);
        $pref64 = [];
        if ($s['pref64_enable']) {
            $pref64['enable'] = true;
        }
        if ($s['pref64_lifetime'] !== '') {
            $pref64['lifetime'] = $s['pref64_lifetime'];
        }
        if (config_path_enabled('system', 'allow_nat64_prefix_override') && $s['pref64_prefix'] !== '') {
            $pref64['prefix'] = $s['pref64_prefix'];
        }
        if ($pref64) {
            $conf['pref64'] = $pref64;
        }
        self::put_list($conf, 'radnsserver', $dns);
        $conf['radvd-dns'] = $s['radvd_dns'] ? 'enabled' : 'disabled';
        self::put_flag($conf, 'rasamednsasdhcp6', $s['rasamednsasdhcp6']);
        unset($conf['subnets']);
        if ($subnets) {
            $conf['subnets'] = ['item' => $subnets];
        }

        config_set_path("dhcpdv6/{$if}", $conf);
        pfoui_checked_write(fn () => $this->write_config('Router Advertisements settings saved'));
        services_radvd_configure();
    }

    private function save_relay(array $values): void {
        $stored = config_get_path('dhcrelay6', []);
        $stored = is_array($stored) ? $stored : [];
        $s = $this->merge([
            'enable' => config_path_enabled('dhcrelay6'),
            'interface' => array_values(array_filter(explode(',', (string) ($stored['interface'] ?? '')))),
            'agentoption' => config_path_enabled('dhcrelay6', 'agentoption'),
            'carpstatusvip' => (string) ($stored['carpstatusvip'] ?? 'none') ?: 'none',
            'server' => array_values(array_filter(explode(',', (string) ($stored['server'] ?? '')))),
        ], $values);

        $errors = [];
        $allowed = PfOpenUIDhcp6::relay_interfaces();
        foreach ($s['interface'] as $if) {
            if (!is_string($if) || !isset($allowed[$if])) {
                $errors[] = 'A downstream interface has no IPv6 address or does not exist.';
                break;
            }
        }
        $servers = array_values(array_filter($s['server'], fn($item) => $item !== ''));
        foreach ($servers as $server) {
            if (!is_string($server) || !is_ipaddrv6($server)) {
                $errors[] = 'Every upstream server must be a valid IPv6 address.';
                break;
            }
        }
        if ($s['carpstatusvip'] !== 'none' && !isset(PfOpenUIDhcp6::carp_vips()[$s['carpstatusvip']])) {
            $errors[] = 'Unknown CARP virtual IP.';
        }
        if ($s['enable']) {
            if (!$s['interface']) {
                $errors[] = 'Interface is required.';
            }
            if (!$servers) {
                $errors[] = 'At least one Upstream Server must be specified.';
            }
            if (PfOpenUIDhcp6::server_blocks_relay()) {
                $errors[] = 'DHCPv6 Relay cannot be enabled while the DHCPv6 Server is enabled on any interface.';
            }
        }
        if ($errors) {
            $this->refuse($errors);
        }

        $conf = $stored;
        self::put_flag($conf, 'enable', $s['enable']);
        if ($s['interface']) {
            $conf['interface'] = implode(',', $s['interface']);
        } else {
            unset($conf['interface']);
        }
        self::put_flag($conf, 'agentoption', $s['agentoption']);
        $conf['server'] = implode(',', $servers);
        $conf['carpstatusvip'] = $s['carpstatusvip'];
        config_set_path('dhcrelay6', $conf);
        pfoui_checked_write(fn () => $this->write_config('DHCPv6 Relay settings saved'));
        services_dhcrelay6_configure();
    }

    private function save_kea(array $values): void {
        if (!dhcp_is_backend('kea')) {
            $this->refuse(['These settings need the Kea backend.']);
        }
        $s = $this->merge(PfOpenUIDhcp6::kea_settings(), $values);
        foreach (['ha_scertref' => kea_server_cert_list(), 'ha_ccertref' => kea_client_cert_list()] as $key => $certs) {
            if ($s[$key] !== '' && !array_key_exists($s[$key], $certs)) {
                $this->refuse(['Unknown certificate.']);
            }
        }
        if (!in_array($s['ha_role'], ['primary', 'standby'])) {
            $this->refuse(['Invalid node role.']);
        }

        # The stock page's own function reads the form from $_POST, where an unticked box is missing.
        $_POST = [];
        foreach ($s as $key => $value) {
            if ($value === false) {
                continue;
            }
            $_POST[$key] = $value === true ? 'yes' : $value;
        }
        [$errors] = dhcp6_do_settings_post();
        $_POST = [];
        if ($errors) {
            $this->refuse($errors);
        }
        if (is_subsystem_dirty('dhcpd6')) {
            $this->apply_server();
        }
    }

    private function change_leases(string $action): void {
        $address = $this->target->value;
        $kea = dhcp_is_backend('kea');
        if ($action === 'clear_leases') {
            if ($kea) {
                system_clear_all_kea6leases();
            } else {
                killbyname('dhcpd');
                sleep(2);
                unlink_if_exists(g_get('dhcpd_chroot_path') . '/var/db/dhcpd6.leases*');
                services_dhcpd_configure();
            }
            return;
        }

        if ($action === 'delete_prefix') {
            if (!$kea) {
                $this->refuse(['Delegated prefixes can only be deleted with the Kea backend.']);
            }
            $address = explode('/', $address)[0];
        }
        if (!is_ipaddrv6($address)) {
            $this->refuse(['A valid IPv6 address is required.']);
        }
        if ($kea) {
            system_del_kea6lease($address, $action === 'delete_prefix' ? 'IA_PD' : 'IA_NA');
            return;
        }

        $file = g_get('dhcpd_chroot_path') . '/var/db/dhcpd6.leases';
        killbyname('dhcpd');
        $old = explode("\n", (string) file_get_contents($file));
        $new = [];
        for ($i = 0; $i < count($old); $i++) {
            if ($old[$i] == "  iaaddr {$address} {") {
                # The address is two lines into its lease: drop those, then skip to the end of the lease.
                array_pop($new);
                array_pop($new);
                while ($i < count($old) && $old[$i] != '}') {
                    $i++;
                }
            } else {
                $new[] = $old[$i];
            }
        }
        file_put_contents($file, implode("\n", $new));
        services_dhcpd_configure();
    }
}
