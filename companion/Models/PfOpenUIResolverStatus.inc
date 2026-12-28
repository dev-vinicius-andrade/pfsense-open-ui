<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > DNS Resolver, the infrastructure cache. */
class PfOpenUIResolverStatus extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    protected function state(): array {
        global $g;
        if (!config_path_enabled('unbound') || !is_service_running('unbound')) {
            return ['running' => false, 'hosts' => []];
        }
        $lines = [];
        exec('/usr/local/sbin/unbound-control -c ' . escapeshellarg("{$g['unbound_chroot_path']}/unbound.conf") .
            ' dump_infra', $lines);
        $hosts = [];
        foreach ($lines as $line) {
            $parts = explode(' ', $line);
            if (count($parts) < 4) {
                continue;
            }
            $host = ['server' => $parts[0], 'zone' => $parts[1]];
            if ($parts[3] === 'expired') {
                $host += ['ttl' => 'expired', 'rto' => $parts[5] ?? ''];
            } else {
                $keys = ['ttl' => 3, 'ping' => 5, 'var' => 7, 'rtt' => 9, 'rto' => 11, 'timeout_a' => 13,
                    'timeout_aaaa' => 15, 'timeout_other' => 17];
                foreach ($keys as $key => $at) {
                    $host[$key] = $parts[$at] ?? '';
                }
            }
            $hosts[] = $host;
        }
        return ['running' => true, 'hosts' => $hosts];
    }
}
