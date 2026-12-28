<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\ObjectField;

/**
 * pfsense-open-ui: what the stock DHCPv6 Server, DHCPv6 Relay and Router Advertisement pages show. Changes go through
 * PfOpenUIDhcp6Change.
 */
class PfOpenUIDhcp6 extends Model {
    public ObjectField $state;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->state = new ObjectField(default: [], read_only: true, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public static function load_includes(): void {
        require_once '/usr/local/pfSense/include/www/services_dhcp.inc';
        require_once 'config.inc';
        require_once 'util.inc';
        require_once 'interfaces.inc';
        require_once 'pfsense-utils.inc';
        require_once 'filter.inc';
        require_once 'services.inc';
        require_once 'system.inc';
        require_once 'certs.inc';
        require_once 'parser_dhcpv6_leases.inc';
        require_once 'Net/IPv6.php';
    }

    public function get_internal(): array {
        self::load_includes();
        $iflist = get_configured_interface_with_descr();
        $kea = dhcp_is_backend('kea');

        $interfaces = [];
        foreach ($iflist as $if => $descr) {
            $address = config_get_path("interfaces/{$if}/ipaddrv6", 'none');
            $routable = is_ipaddrv6($address) && !is_linklocal($address);
            $server = config_path_enabled("dhcpdv6/{$if}") || $address == 'track6' || $routable;
            $ra = config_path_enabled("dhcpdv6/{$if}") || $address == 'track6' || $address == 'none' || $routable;
            if (!$server && !$ra) {
                continue;
            }

            $mappings = [];
            foreach (config_get_path("dhcpdv6/{$if}/staticmap", []) as $index => $map) {
                $mappings[] = ['index' => $index] + self::mapping($map);
            }
            $pools = [];
            foreach (config_get_path("dhcpdv6/{$if}/pool", []) as $index => $pool) {
                $pools[] = ['index' => $index] + self::settings($pool, true);
            }

            $interfaces[] = [
                'id' => $if,
                'descr' => $descr,
                'server_available' => $server,
                'ra_available' => $ra,
                'address_mode' => $address == 'track6' ? 'track6' : ($address == 'none' || !$address ? 'none' : 'static'),
                'subnet' => self::subnet($if),
                'settings' => self::settings(config_get_path("dhcpdv6/{$if}", []), false),
                'static_mappings' => $mappings,
                'pools' => $pools,
                'ra' => self::ra(config_get_path("dhcpdv6/{$if}", [])),
                'ra_interfaces' => self::ra_interfaces($if),
            ];
        }

        $relay = config_get_path('dhcrelay6', []);
        $relay_interfaces = [];
        foreach (self::relay_interfaces() as $if => $descr) {
            $relay_interfaces[] = ['id' => $if, 'label' => $descr];
        }
        $vips = [];
        foreach (self::carp_vips() as $vip => $label) {
            $vips[] = ['id' => $vip, 'label' => $label];
        }

        return [
            'state' => [
                'backend' => dhcp_get_backend(),
                'domain' => (string) config_get_path('system/domain', ''),
                'nat64_override' => config_path_enabled('system', 'allow_nat64_prefix_override'),
                'interfaces' => $interfaces,
                'relay' => [
                    'enable' => config_path_enabled('dhcrelay6'),
                    'interface' => array_values(array_filter(explode(',', (string) ($relay['interface'] ?? '')))),
                    'agentoption' => config_path_enabled('dhcrelay6', 'agentoption'),
                    'carpstatusvip' => (string) ($relay['carpstatusvip'] ?? 'none') ?: 'none',
                    'server' => array_values(array_filter(explode(',', (string) ($relay['server'] ?? '')))),
                ],
                'relay_interfaces' => $relay_interfaces,
                'carp_vips' => $vips,
                'relay_blocks_server' => self::relay_blocks_server(),
                'server_blocks_relay' => self::server_blocks_relay(),
                'kea' => $kea ? self::kea_settings() : null,
                'server_certs' => $kea ? self::certs(kea_server_cert_list()) : [],
                'client_certs' => $kea ? self::certs(kea_client_cert_list()) : [],
            ],
        ];
    }

    /** The prefix a range has to lie in, as the stock server page works it out. */
    public static function subnet(string $if): array {
        $track = config_get_path("interfaces/{$if}/ipaddrv6") == 'track6';
        $ip = $track ? '::' : get_interface_ipv6($if);
        $length = $track ? 64 : get_interface_subnetv6($if);
        $out = ['prefix' => '', 'length' => 0, 'from' => '', 'to' => '', 'delegated_from' => ''];
        if (!is_ipaddrv6($ip)) {
            return $out;
        }
        $out['prefix'] = gen_subnetv6($ip, $length);
        $out['length'] = (int) $length;
        $out['from'] = $out['prefix'];
        $out['to'] = gen_subnetv6_max($ip, $length);
        if ($track) {
            $parent = config_get_path("interfaces/{$if}/track6-interface");
            $out['delegated_from'] = convert_friendly_interface_to_friendly_descr($parent) . '/' .
                config_get_path("interfaces/{$if}/track6-prefix-id");
        }
        return $out;
    }

    private static function strings(mixed $value): array {
        return array_values(array_map('strval', is_array($value) ? $value : []));
    }

    /** One scope: the interface (primary pool) or an additional pool. The DDNS key is never returned. */
    public static function settings(mixed $conf, bool $pool): array {
        $conf = is_array($conf) ? $conf : [];
        $options = [];
        foreach (array_get_path($conf, 'numberoptions/item', []) as $option) {
            $options[] = ['number' => (string) $option['number'], 'value' => (string) base64_decode($option['value'])];
        }
        $denyunknown = '';
        if (isset($conf['denyunknown'])) {
            $denyunknown = empty($conf['denyunknown']) ? 'enabled' : (string) $conf['denyunknown'];
        }

        $out = [
            'range_from' => (string) array_get_path($conf, 'range/from', ''),
            'range_to' => (string) array_get_path($conf, 'range/to', ''),
            'denyunknown' => $denyunknown,
        ];
        foreach (['domain', 'domainsearchlist', 'defaultleasetime', 'maxleasetime', 'ddnsdomain', 'ddnsdomainprimary',
            'ddnsdomainsecondary', 'ddnsdomainkeyname', 'ddnsdomainkeyalgorithm', 'ddnsclientupdates', 'tftp', 'ldap',
            'bootfile_url'] as $key) {
            $out[$key] = (string) ($conf[$key] ?? '');
        }
        foreach (['ddnsupdate', 'ddnsforcehostname', 'ddnsreverse', 'netboot'] as $key) {
            $out[$key] = isset($conf[$key]);
        }
        $out['ddnsdomainkey_set'] = !empty($conf['ddnsdomainkey']);
        $out['dnsserver'] = self::strings($conf['dnsserver'] ?? []);
        $out['ntpserver'] = self::strings($conf['ntpserver'] ?? []);
        $out['numberoptions'] = $options;
        $out['custom_kea_config'] = (string) base64_decode((string) ($conf['custom_kea_config'] ?? ''));
        $out['pdprefix'] = (string) ($conf['pdprefix'] ?? '');
        $out['pdprefixlen'] = (string) ($conf['pdprefixlen'] ?? '');
        $out['pddellen'] = (string) ($conf['pddellen'] ?? '');

        if ($pool) {
            $out['descr'] = (string) ($conf['descr'] ?? '');
            return $out;
        }
        return $out + [
            'enable' => isset($conf['enable']),
            'dhcp6c_dns' => ($conf['dhcp6c-dns'] ?? '') !== 'disabled',
            'dnsregpolicy' => (string) ($conf['dnsregpolicy'] ?? '') ?: 'default',
            'earlydnsregpolicy' => (string) ($conf['earlydnsregpolicy'] ?? '') ?: 'default',
            'prefixrange_from' => (string) array_get_path($conf, 'prefixrange/from', ''),
            'prefixrange_to' => (string) array_get_path($conf, 'prefixrange/to', ''),
            'prefixrange_length' => (string) array_get_path($conf, 'prefixrange/prefixlength', ''),
            'dhcpv6leaseinlocaltime' => ($conf['dhcpv6leaseinlocaltime'] ?? '') == 'yes',
        ];
    }

    public static function mapping(mixed $map): array {
        $map = is_array($map) ? $map : [];
        $out = [];
        foreach (['duid', 'ipaddrv6', 'hostname', 'descr', 'filename', 'rootpath', 'pdprefix'] as $key) {
            $out[$key] = (string) ($map[$key] ?? '');
        }
        $out['earlydnsregpolicy'] = (string) ($map['earlydnsregpolicy'] ?? '') ?: 'default';
        $out['custom_kea_config'] = (string) base64_decode((string) ($map['custom_kea_config'] ?? ''));
        return $out;
    }

    public static function ra(mixed $conf): array {
        $conf = is_array($conf) ? $conf : [];
        $out = [];
        foreach (['ravalidlifetime', 'rapreferredlifetime', 'raminrtradvinterval', 'ramaxrtradvinterval',
            'raadvdefaultlifetime', 'rainterface', 'radomainsearchlist'] as $key) {
            $out[$key] = (string) ($conf[$key] ?? '');
        }
        $subnets = [];
        foreach (array_get_path($conf, 'subnets/item', []) as $subnet) {
            $subnets[] = (string) $subnet;
        }
        return $out + [
            'ramode' => (string) ($conf['ramode'] ?? '') ?: 'disabled',
            'rapriority' => (string) ($conf['rapriority'] ?? '') ?: 'medium',
            'pref64_enable' => isset($conf['pref64']['enable']),
            'pref64_prefix' => (string) ($conf['pref64']['prefix'] ?? ''),
            'pref64_lifetime' => (string) ($conf['pref64']['lifetime'] ?? ''),
            'radnsserver' => self::strings($conf['radnsserver'] ?? []),
            'radvd_dns' => ($conf['radvd-dns'] ?? '') != 'disabled',
            'rasamednsasdhcp6' => isset($conf['rasamednsasdhcp6']),
            'subnets' => $subnets,
        ];
    }

    /** The link-local virtual IPs of an interface that Router Advertisement can be sent from. */
    public static function ra_interfaces(string $if): array {
        $out = [];
        foreach (get_configured_vip_list('inet6') as $name => $vip) {
            $parent = get_configured_vip_interface($name);
            if (substr($parent, 0, 4) == '_vip') {
                $parent = get_configured_vip_interface($parent);
            }
            if ($parent == $if && is_linklocal($vip)) {
                $out[] = ['id' => (string) $name, 'label' => get_vip_descr($vip) . ' - ' . $vip];
            }
        }
        return $out;
    }

    public static function relay_interfaces(): array {
        $out = [];
        foreach (get_configured_interface_with_descr() as $if => $descr) {
            if (get_interface_ipv6($if) && !is_pseudo_interface(convert_friendly_interface_to_real_interface_name($if))) {
                $out[$if] = $descr;
            }
        }
        return $out;
    }

    public static function carp_vips(): array {
        $out = [];
        foreach (get_configured_vip_list_with_descr('inet6', VIP_CARP) as $vip => $label) {
            if (get_interface_ip($vip) && !is_pseudo_interface(convert_friendly_interface_to_real_interface_name($vip))) {
                $out[$vip] = $label;
            }
        }
        return $out;
    }

    public static function relay_blocks_server(): bool {
        $relay = config_get_path('dhcrelay6');
        if (!is_array($relay) || !isset($relay['enable']) || empty($relay['interface'])) {
            return false;
        }
        $iflist = get_configured_interface_with_descr();
        foreach (explode(',', $relay['interface']) as $if) {
            if (isset($iflist[$if]) && !link_interface_to_bridge($if)) {
                return true;
            }
        }
        return false;
    }

    public static function server_blocks_relay(): bool {
        foreach (config_get_path('dhcpdv6', []) as $if => $conf) {
            if (!empty($conf) && isset($conf['enable']) && config_path_enabled("interfaces/{$if}")) {
                return true;
            }
        }
        return false;
    }

    /** The Settings tab of the Kea backend. */
    public static function kea_settings(): array {
        $conf = config_get_path('kea6', []);
        $conf = is_array($conf) ? $conf : [];
        $out = [
            'loglevel' => (string) ($conf['loglevel'] ?? 'default'),
            'loglevel_leases' => (string) ($conf['loglevel_leases'] ?? 'default'),
            'dnsreg' => isset($conf['dnsreg']),
            'earlydnsreg' => isset($conf['earlydnsreg']),
            'ha_enable' => isset($conf['ha']['enable']),
            'ha_role' => (string) array_get_path($conf, 'ha/role', 'primary'),
            'ha_tls' => isset($conf['ha']['tls']),
            'ha_mutualtls' => isset($conf['ha']['mutualtls']),
            'custom_kea_config' => (string) base64_decode((string) ($conf['custom_kea_config'] ?? '')),
        ];
        foreach (['localname', 'localip', 'localport', 'remotename', 'remoteip', 'remoteport', 'scertref', 'ccertref',
            'heartbeatdelay', 'maxresponsedelay', 'maxackdelay', 'maxunackedclients',
            'maxrejectedleaseupdates'] as $key) {
            $out["ha_{$key}"] = (string) array_get_path($conf, "ha/{$key}", '');
        }
        return $out;
    }

    private static function certs(array $list): array {
        $out = [];
        foreach ($list as $ref => $label) {
            $out[] = ['id' => (string) $ref, 'label' => (string) $label];
        }
        return $out;
    }
}
