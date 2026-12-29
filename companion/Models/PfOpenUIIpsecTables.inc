<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > IPsec: Leases, SADs and SPDs. */
class PfOpenUIIpsecTables extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    protected function state(): array {
        require_once 'ipsec.inc';
        $mobile = ipsec_dump_mobile();
        $pools = array_map(
            fn ($p) => $p + ['lease' => []],
            array_values((array) ($mobile['pool'] ?? [])),
        );
        return [
            'mobile_enabled' => config_path_enabled('ipsec/client'),
            'pools' => $pools,
            'sad' => array_values((array) ipsec_dump_sad()),
            'spd' => array_values((array) ipsec_dump_spd()),
        ];
    }

    protected function save(array $input): void {
        if (($input['action'] ?? '') !== 'delete_sa') {
            $this->reject('Unknown action.');
        }
        require_once 'ipsec.inc';
        // Only an association that is listed now can be removed, so no request text reaches setkey.
        foreach (ipsec_dump_sad() as $sa) {
            if (($sa['spi'] ?? null) === $this->text($input, 'spi', 16) && ($sa['src'] ?? null) === $this->text($input, 'src')
                && ($sa['dst'] ?? null) === $this->text($input, 'dst')) {
                if (!ctype_xdigit($sa['spi']) || !in_array($sa['proto'] ?? '', ['esp', 'ah'], true)) {
                    break;
                }
                $pipe = popen('/sbin/setkey -c > /dev/null 2>&1', 'w');
                fwrite($pipe, "delete {$sa['src']} {$sa['dst']} {$sa['proto']} 0x{$sa['spi']} ;\n");
                pclose($pipe);
                sleep(1);
                return;
            }
        }
        $this->reject('That security association no longer exists.');
    }
}
