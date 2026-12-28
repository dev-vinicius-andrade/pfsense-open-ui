<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > CARP, the parts the REST API leaves out: each virtual IP, demotion and pfsync. */
class PfOpenUICarpStatus extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    protected function state(): array {
        $vips = [];
        $all = $this->section('virtualip/vip');
        foreach ($all as $vip) {
            if (($vip['mode'] ?? '') !== 'carp') {
                continue;
            }
            $name = "_vip{$vip['uniqid']}";
            $addresses = ["{$vip['subnet']}/{$vip['subnet_bits']}"];
            foreach ($all as $alias) {
                if (($alias['mode'] ?? '') === 'ipalias' && ($alias['interface'] ?? '') === $name) {
                    $addresses[] = "{$alias['subnet']}/{$alias['subnet_bits']}";
                }
            }
            $vips[] = [
                'interface' => convert_friendly_interface_to_friendly_descr($vip['interface']),
                'vhid' => (string) $vip['vhid'],
                'addresses' => $addresses,
                'description' => $vip['descr'] ?? '',
                'status' => get_carp_status() ? get_carp_interface_status($name) : 'DISABLED',
            ];
        }
        $hosts = [];
        exec('/sbin/pfctl -sc | /usr/bin/tail -n +2 | /usr/bin/sort', $hosts);
        return [
            'vips' => $vips,
            'demotion' => (int) get_single_sysctl('net.inet.carp.demotion'),
            'host_ids' => array_values(array_map(fn($id) => strtolower(ltrim(trim($id), '0')), $hosts)),
            'this_host_id' => strtolower(ltrim((string) filter_get_host_id(), '0')),
        ];
    }

    protected function save(array $input): void {
        if (($input['action'] ?? '') !== 'reset_demotion') {
            $this->reject('Unknown action.');
        }
        set_single_sysctl('net.inet.carp.demotion', (string) (0 - (int) get_single_sysctl('net.inet.carp.demotion')));
        sleep(1);
    }
}
