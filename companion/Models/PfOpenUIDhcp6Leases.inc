<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\ObjectField;

/** pfsense-open-ui: what Status > DHCPv6 Leases shows. */
class PfOpenUIDhcp6Leases extends Model {
    public ObjectField $state;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->state = new ObjectField(default: [], read_only: true, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        PfOpenUIDhcp6::load_includes();
        $kea = dhcp_is_backend('kea');
        $ndp = get_ndpdata();
        $words = [];
        foreach (['online' => 'active/online', 'offline' => 'idle/offline', 'active' => 'active',
            'expired' => 'expired', 'reserved' => 'reserved', 'released' => 'released', 'dynamic' => 'dynamic',
            'static' => 'static'] as $key => $text) {
            $words[$key] = gettext($text);
        }

        $leases = [];
        $prefixes = [];
        $pools = [];
        $available = true;
        if ($kea) {
            $leases = system_get_kea6leases()['lease'];
            $prefixes = system_get_kea6prefixes();
            $available = file_exists(g_get('varrun_path') . '/kea/kea6-ctrl-socket');
        } else {
            $file = g_get('dhcpd_chroot_path') . '/var/db/dhcpd6.leases';
            $available = is_file($file);
            $mappings = [];
            if ($available) {
                gui_parse_leases($pools, $leases, $prefixes, $mappings, file_get_contents($file), $ndp, $words);
            }
            $leases = $leases ? array_remove_duplicate($leases, 'ip') : [];
            $prefixes = $prefixes ? array_remove_duplicate($prefixes, 'prefix') : [];
            foreach (config_get_path('interfaces', []) as $if => $unused) {
                foreach (config_get_path("dhcpdv6/{$if}/staticmap", []) as $map) {
                    $ip = merge_ipv6_delegated_prefix(get_interface_ipv6($if), $map['ipaddrv6'], get_interface_subnetv6($if));
                    $leases[] = [
                        'ip' => $ip,
                        'type' => $words['static'],
                        'act' => $words['static'],
                        'if' => $if,
                        'duid' => $map['duid'],
                        'hostname' => $map['hostname'],
                        'descr' => $map['descr'],
                        'online' => isset($ndp[$ip]) ? $words['online'] : $words['offline'],
                    ];
                }
            }
        }

        $vendors = load_mac_manufacturer_table();
        $rows = [];
        foreach ($leases as $lease) {
            $rows[] = self::row($lease, (string) ($lease['ip'] ?? ''), (string) ($lease['ip'] ?? ''), $words, $ndp, $vendors);
        }
        $delegated = [];
        foreach ($prefixes as $lease) {
            $address = (string) ($lease['prefix'] ?? $lease['ip'] ?? '');
            $delegated[] = self::row($lease, $address, (string) ($lease['routed-to'] ?? ''), $words, $ndp, $vendors);
        }
        $failover = [];
        foreach ($pools as $pool) {
            $failover[] = [
                'name' => (string) ($pool['name'] ?? ''),
                'mystate' => (string) ($pool['mystate'] ?? ''),
                'mydate' => (string) ($pool['mydate'] ?? ''),
                'peerstate' => (string) ($pool['peerstate'] ?? ''),
                'peerdate' => (string) ($pool['peerdate'] ?? ''),
            ];
        }

        return [
            'state' => [
                'backend' => dhcp_get_backend(),
                'available' => $available,
                'leases' => $rows,
                'prefixes' => $delegated,
                'failover' => $failover,
            ],
        ];
    }

    private static function row(array $lease, string $address, string $client, array $words, array $ndp, mixed $vendors): array {
        $status = array_search($lease['act'] ?? '', $words);
        $type = ($lease['type'] ?? '') == $words['static'] ? 'static' : 'dynamic';
        $static = $type === 'static';
        $if = (string) ($lease['if'] ?? '');
        if ($if === '' && is_ipaddrv6($address)) {
            $if = (string) convert_real_interface_to_friendly_interface_name(guess_interface_from_ip($address));
        }
        $mac = trim((string) ($ndp[$client]['mac'] ?? ''));
        $vendor = '';
        if (strlen($mac) >= 8) {
            $vendor = (string) ($vendors[strtoupper($mac[0] . $mac[1] . $mac[3] . $mac[4] . $mac[6] . $mac[7])] ?? '');
        }
        return [
            'ip' => $address,
            'interface' => $if,
            'type' => $type,
            'status' => $status ?: 'active',
            'online' => ($lease['online'] ?? '') == $words['online'],
            'duid' => (string) ($lease['duid'] ?? ''),
            'iaid' => (string) ($lease['iaid'] ?? ''),
            'mac' => $mac,
            'vendor' => $vendor,
            'hostname' => (string) ($lease['hostname'] ?? ''),
            'descr' => (string) ($lease['descr'] ?? ''),
            'starts' => $static ? '' : (string) ($lease['starts'] ?? $lease['start'] ?? ''),
            'ends' => $static ? '' : (string) ($lease['ends'] ?? $lease['end'] ?? ''),
            'routed_to' => (string) ($lease['routed-to'] ?? ''),
        ];
    }
}
