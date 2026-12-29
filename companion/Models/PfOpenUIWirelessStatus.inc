<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > Wireless: nearby networks and associated peers. */
class PfOpenUIWirelessStatus extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const MAC = '/([0-9a-f]{2}(?::[0-9a-f]{2}){5})/i';

    private function wireless(): array {
        require_once 'interfaces.inc';
        $found = [];
        foreach (get_configured_interface_with_descr() as $name => $description) {
            $port = get_real_interface($name);
            if (is_interface_wireless($port)) {
                $found[$name] = ['name' => $name, 'description' => $description, 'port' => $port];
            }
        }
        return $found;
    }

    private function lines(string $port, string $what): array {
        exec('/sbin/ifconfig ' . escapeshellarg($port) . " list {$what} 2>&1", $lines);
        array_shift($lines);
        return $lines;
    }

    protected function state(): array {
        $interfaces = [];
        foreach ($this->wireless() as $interface) {
            $networks = [];
            foreach ($this->lines($interface['port'], 'scan') as $line) {
                $parts = preg_split(self::MAC, $line, 2, PREG_SPLIT_DELIM_CAPTURE);
                if (count($parts) < 3) {
                    continue;
                }
                $rest = preg_split('/ +/', trim($parts[2]));
                $networks[] = [
                    'ssid' => trim($parts[0]), 'bssid' => $parts[1], 'channel' => $rest[0] ?? '', 'rate' => $rest[1] ?? '',
                    'rssi' => $rest[2] ?? '', 'interval' => $rest[3] ?? '', 'capabilities' => implode(' ', array_slice($rest, 4)),
                ];
            }
            $peers = [];
            foreach ($this->lines($interface['port'], 'sta') as $line) {
                $f = preg_split('/ +/', trim($line));
                if (count($f) >= 9) {
                    $peers[] = [
                        'address' => $f[0], 'aid' => $f[1], 'channel' => $f[2], 'rate' => $f[3], 'rssi' => $f[4],
                        'idle' => $f[5], 'txseq' => $f[6], 'rxseq' => $f[7], 'capabilities' => implode(' ', array_slice($f, 8)),
                    ];
                }
            }
            $interfaces[] = ['name' => $interface['name'], 'description' => $interface['description'],
                'networks' => $networks, 'peers' => $peers];
        }
        return ['interfaces' => $interfaces];
    }

    protected function save(array $input): void {
        $wireless = $this->wireless();
        $name = $this->text($input, 'interface');
        if (($input['action'] ?? '') !== 'rescan' || !isset($wireless[$name])) {
            $this->reject('Unknown action or interface.');
        }
        mwexec_bg('/sbin/ifconfig ' . escapeshellarg($wireless[$name]['port']) . ' scan');
    }
}
