<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > Package Logs: the logs that installed packages declare. */
class PfOpenUIPackageLogs extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const TAIL = 524288;

    private ?array $log = null;

    /** Package name => log file below /var/log. */
    private function logs(): array {
        $logs = [];
        foreach ($this->section('installedpackages/package') as $package) {
            $file = (string) ($package['logging']['logfilename'] ?? '');
            if ($file !== '' && !str_contains($file, '..') && preg_match('#^[A-Za-z0-9._/-]+$#', $file)) {
                $logs[(string) $package['name']] = "/var/log/{$file}";
            }
        }
        return $logs;
    }

    protected function state(): array {
        return ['packages' => array_keys($this->logs()), 'log' => $this->log];
    }

    protected function save(array $input): void {
        $logs = $this->logs();
        $package = $this->text($input, 'package');
        if (($input['action'] ?? '') !== 'read' || !isset($logs[$package])) {
            $this->reject('Unknown package.');
        }
        $lines = (int) ($this->number($input, 'lines', 1, 2000) ?: 500);
        $text = '';
        if (is_readable($logs[$package])) {
            $size = filesize($logs[$package]);
            $text = (string) file_get_contents($logs[$package], false, null, max(0, $size - self::TAIL));
        }
        $all = $text === '' ? [] : explode("\n", rtrim($text, "\n"));
        // Newest first, as the stock page shows them by default.
        $this->log = ['package' => $package, 'lines' => array_reverse(array_slice($all, -$lines))];
    }
}
