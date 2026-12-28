<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Diagnostics > Sockets, States Summary, System Activity and S.M.A.R.T. Status.
 */
class PfOpenUISystemReport extends Model {
    private const ROW_LIMIT = 500;
    private const SMART_TYPES = [
        'info' => ['x', 'a', 'i', 'H', 'c', 'A'],
        'log' => [
            'error', 'xerror', 'selftest', 'xselftest', 'selective', 'directory', 'scttemp', 'devstat', 'sataphy',
            'sasphy', 'nvmelog', 'ssd',
        ],
        'test' => ['offline', 'short', 'long', 'conveyance'],
    ];

    public StringField $report;
    public BooleanField $all_sockets;
    public StringField $smart_action;
    public StringField $device;
    public StringField $smart_type;
    public StringField $output;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->report = new StringField(required: true, choices: ['sockets', 'states', 'activity', 'smart']);
        $this->all_sockets = new BooleanField(default: false);
        $this->smart_action = new StringField(default: 'drives', choices: ['drives', 'info', 'log', 'test', 'abort']);
        $this->device = new StringField(default: '', allow_empty: true);
        $this->smart_type = new StringField(default: '', allow_empty: true);

        $this->output = new StringField(default: '', allow_empty: true, read_only: true, maximum_length: 33554432);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        require_once 'pfsense-utils.inc';
        set_time_limit(0);

        match ($this->report->value) {
            'sockets' => $this->sockets(),
            'states' => $this->states(),
            'activity' => $this->activity(),
            'smart' => $this->smart(),
        };
    }

    private static function refuse(string $message): ValidationError {
        return new ValidationError(message: $message, response_id: 'PFOPENUI_REPORT_REFUSED');
    }

    private static function run(string $command): string {
        exec("{$command} 2>&1", $lines);
        return mb_convert_encoding(implode("\n", $lines), 'UTF-8', 'UTF-8');
    }

    private function sockets(): void {
        $listening = $this->all_sockets->value ? '' : 'l';
        $this->output->value = json_encode([
            'ipv4' => self::run("/usr/bin/sockstat -4{$listening}"),
            'ipv6' => self::run("/usr/bin/sockstat -6{$listening}"),
        ]);
    }

    private function activity(): void {
        $this->output->value = self::run('/usr/bin/top -baHS 999');
    }

    /** The address and port of one end of a state, as the pfSense page reads them. */
    private static function end_of(string $text): array {
        $parts = explode(':', $text);
        if (count($parts) <= 2) {
            return [trim($parts[0]), trim($parts[1] ?? '')];
        }
        preg_match('/([0-9a-f:]+)(\[([0-9]+)\])?/i', $text, $found);
        return [$found[1] ?? $text, $found[3] ?? ''];
    }

    private static function count_state(array &$table, string $ip, string $proto, string $from, string $to): void {
        $table[$ip]['states'] = ($table[$ip]['states'] ?? 0) + 1;
        $entry = &$table[$ip]['protocols'][$proto];
        $entry['states'] = ($entry['states'] ?? 0) + 1;
        if ($from !== '') {
            $entry['from'][$from] = ($entry['from'][$from] ?? 0) + 1;
        }
        if ($to !== '') {
            $entry['to'][$to] = ($entry['to'][$to] ?? 0) + 1;
        }
    }

    /** The busiest ports, such as "443: 12, 53: 4". */
    private static function top_ports(array $ports): string {
        arsort($ports);
        $text = [];
        foreach (array_slice($ports, 0, 10, true) as $port => $count) {
            $text[] = "{$port}: {$count}";
        }
        return implode(', ', $text);
    }

    /** The addresses with the most states first. */
    private static function rows(array $table): array {
        uasort($table, fn($a, $b) => $b['states'] <=> $a['states']);
        $rows = [];
        foreach (array_slice($table, 0, self::ROW_LIMIT, true) as $ip => $info) {
            $protocols = [];
            foreach ($info['protocols'] as $proto => $counts) {
                $protocols[] = [
                    'protocol' => (string) $proto,
                    'states' => $counts['states'],
                    'source_ports' => count($counts['from'] ?? []),
                    'destination_ports' => count($counts['to'] ?? []),
                    'top_source_ports' => self::top_ports($counts['from'] ?? []),
                    'top_destination_ports' => self::top_ports($counts['to'] ?? []),
                ];
            }
            $rows[] = ['ip' => (string) $ip, 'states' => $info['states'], 'protocols' => $protocols];
        }
        return $rows;
    }

    private function states(): void {
        exec('/sbin/pfctl -s state', $states);
        $source = $destination = $both = $pairs = [];

        foreach ($states as $line) {
            $fields = preg_split('/\s+/', trim($line));
            if (count($fields) < 4) {
                continue;
            }
            array_shift($fields);
            $proto = array_shift($fields);
            array_pop($fields);
            $info = implode(' ', $fields);

            # With NAT, count the inside address.
            if (str_contains($info, ') ->')) {
                $info = preg_replace('/(\S+) \((\S+)\)/U', '$2', $info);
            } elseif (str_contains($info, ') <-')) {
                $info = preg_replace('/(\S+) \((\S+)\)/U', '$1', $info);
            }

            $ends = preg_split('/\<?-\>?/', $info);
            $forward = str_contains($info, '->');
            [$from_ip, $from_port] = self::end_of(trim($ends[$forward ? 0 : count($ends) - 1]));
            [$to_ip, $to_port] = self::end_of(trim($ends[$forward ? count($ends) - 1 : 0]));

            self::count_state($source, $from_ip, $proto, $from_port, $to_port);
            self::count_state($destination, $to_ip, $proto, $from_port, $to_port);
            self::count_state($pairs, "{$from_ip} -> {$to_ip}", $proto, $from_port, $to_port);
            self::count_state($both, $from_ip, $proto, $from_port, $to_port);
            self::count_state($both, $to_ip, $proto, $from_port, $to_port);
        }

        $this->output->value = json_encode([
            'source' => self::rows($source),
            'destination' => self::rows($destination),
            'total' => self::rows($both),
            'pair' => self::rows($pairs),
        ]);
    }

    private function smart(): void {
        $action = $this->smart_action->value;
        $drives = array_values(get_drive_list());
        if ($action === 'drives') {
            $this->output->value = json_encode($drives);
            return;
        }

        $device = $this->device->value;
        if (!in_array($device, $drives, true) or !preg_match('/^[a-z]+[0-9]+$/', $device)) {
            throw self::refuse('Unknown drive.');
        }
        $smartctl = '/usr/local/sbin/smartctl';
        $target = escapeshellarg("/dev/{$device}");
        if ($action === 'abort') {
            $this->output->value = self::run("{$smartctl} -X {$target}");
            return;
        }

        $type = $this->smart_type->value;
        if (!in_array($type, self::SMART_TYPES[$action], true)) {
            throw self::refuse('Unknown S.M.A.R.T. type.');
        }
        $option = ['info' => '-', 'log' => '-l ', 'test' => '-t '][$action];
        $this->output->value = self::run("{$smartctl} {$option}" . escapeshellarg($type) . " {$target}");
    }
}
