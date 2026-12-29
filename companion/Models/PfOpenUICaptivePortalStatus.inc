<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > Captive Portal. Sessions and vouchers; passwords of sessions are never answered. */
class PfOpenUICaptivePortalStatus extends Model {
    use PfOpenUIJsonTrait;

    /** What the last action hands back. */
    private ?array $result = null;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private function load(): void {
        foreach (['util.inc', 'filter.inc', 'shaper.inc', 'xmlrpc_client.inc', 'captiveportal.inc', 'voucher.inc'] as $file) {
            require_once $file;
        }
    }

    /** The session rows of a zone. Opened read only: captiveportal_read_db() would create a missing database. */
    private function sessions(string $zone): array {
        $path = g_get('vardb_path') . "/captiveportal{$zone}.db";
        if (!file_exists($path)) {
            return [];
        }
        $rows = [];
        try {
            $database = new \SQLite3($path, SQLITE3_OPEN_READONLY);
            $database->busyTimeout(5000);
            $response = @$database->query('SELECT * FROM captiveportal');
            while ($response && ($row = $response->fetchArray(SQLITE3_ASSOC))) {
                $rows[] = $row;
            }
            $database->close();
        } catch (\Exception $e) {
            return [];
        }
        return $rows;
    }

    /** The unexpired vouchers of a roll, read without rewriting the file. */
    private function active_vouchers(string $zone, int $roll): array {
        $path = g_get('vardb_path') . "/voucher_{$zone}_active_{$roll}.db";
        $vouchers = [];
        foreach (file_exists($path) ? file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [] as $line) {
            [$voucher, $timestamp, $minutes] = array_pad(explode(',', $line), 3, 0);
            $expires = (int) $timestamp + 60 * (int) $minutes;
            if ($expires > time()) {
                $vouchers[] = ['voucher' => $voucher, 'roll' => $roll, 'activated' => (int) $timestamp,
                    'expires' => $expires];
            }
        }
        return $vouchers;
    }

    /** voucher_used_count() reads one byte past the bitmask; this counts the same bits without that. */
    private function used_count(int $roll): int {
        $bits = (string) voucher_read_used_db($roll);
        $used = 0;
        for ($i = 1; $i < strlen($bits) * 8; $i++) {
            $used += (ord($bits[$i >> 3]) >> ($i % 8)) & 1;
        }
        return $used;
    }

    private function zone_state(string $zone, array $cp): array {
        global $cpzone, $cpzoneid;
        $cpzone = $zone;
        $cpzoneid = $cp['zoneid'] ?? null;
        $reverse = isset($cp['reverseacct']) && $cp['reverseacct'] !== false;
        $enabled = isset($cp['enable']) && $cp['enable'] !== false;
        $sessions = [];
        foreach ($this->sessions($zone) as $row) {
            $start = (int) $row['allow_time'];
            $ends = [];
            if (!empty($row['session_timeout'])) {
                $ends[] = $start + (int) $row['session_timeout'];
            }
            if (!empty($row['session_terminate_time'])) {
                $ends[] = (int) $row['session_terminate_time'];
            }
            $volume = getVolume($row['ip']);
            $last = (int) captiveportal_get_last_activity($row['ip']);
            $sessions[] = [
                'sessionid' => (string) $row['sessionid'],
                'ip' => (string) $row['ip'],
                'mac' => (string) $row['mac'],
                'username' => (string) $row['username'],
                'authmethod' => (string) $row['authmethod'],
                'start' => $start,
                'last_activity' => $last ?: $start,
                'ends' => empty($ends) ? 0 : min($ends),
                'idle_timeout' => (int) $row['idle_timeout'],
                'bytes_sent' => (int) $volume[$reverse ? 'output_bytes' : 'input_bytes'],
                'bytes_received' => (int) $volume[$reverse ? 'input_bytes' : 'output_bytes'],
            ];
        }
        $vouchers_enabled = config_path_enabled("voucher/{$zone}");
        $rolls = [];
        $active = [];
        foreach ($vouchers_enabled ? config_get_path("voucher/{$zone}/roll", []) : [] as $roll) {
            $number = (int) $roll['number'];
            $current = $this->active_vouchers($zone, $number);
            $used = $this->used_count($number);
            $rolls[] = ['number' => $number, 'minutes' => (int) $roll['minutes'], 'count' => (int) $roll['count'],
                'descr' => (string) ($roll['descr'] ?? ''), 'used' => max(0, $used - count($current)),
                'active' => count($current), 'ready' => max(0, (int) $roll['count'] - $used)];
            array_push($active, ...$current);
        }
        return ['name' => $zone, 'descr' => (string) ($cp['descr'] ?? ''), 'enabled' => $enabled,
            'vouchers_enabled' => $vouchers_enabled, 'sessions' => $sessions, 'vouchers' => $active, 'rolls' => $rolls];
    }

    protected function state(): array {
        $this->load();
        $zones = [];
        foreach ($this->section('captiveportal') as $zone => $cp) {
            if (is_array($cp)) {
                $zones[] = $this->zone_state((string) $zone, $cp);
            }
        }
        $state = ['zones' => $zones];
        if ($this->result !== null) {
            $state['result'] = $this->result;
        }
        return $state;
    }

    protected function save(array $input): void {
        global $cpzone, $cpzoneid;
        $this->load();
        $action = $this->choice($input, 'action', ['disconnect', 'disconnect_all', 'voucher_test', 'voucher_expire']);
        $zone = $this->text($input, 'zone', 64);
        $zones = $this->section('captiveportal');
        if ($zone === '' || !isset($zones[$zone]) || !is_array($zones[$zone])) {
            $this->reject('This captive portal zone does not exist.');
        }
        $cpzone = $zone;
        $cpzoneid = $zones[$zone]['zoneid'] ?? null;
        if ($action === 'disconnect') {
            $session = $this->text($input, 'sessionid', 64);
            if (!preg_match('/^[A-Za-z0-9]+$/', $session) || !in_array($session, array_column($this->sessions($zone), 'sessionid'), true)) {
                $this->reject('This session no longer exists.');
            }
            captiveportal_disconnect_client($session, 6, 'DISCONNECT - KICKED OUT BY ADMINISTRATOR');
            return;
        }
        if ($action === 'disconnect_all') {
            captiveportal_disconnect_all();
            return;
        }
        if (!config_path_enabled("voucher/{$zone}")) {
            $this->reject('Vouchers are not enabled in this zone.');
        }
        $vouchers = trim((string) ($input['vouchers'] ?? ''));
        if ($vouchers === '' || strlen($vouchers) > 8192 || str_contains($vouchers, "\0")) {
            $this->reject('Enter one or more vouchers.');
        }
        if ($action === 'voucher_test') {
            $this->result = ['lines' => array_values((array) voucher_auth($vouchers, 1))];
            return;
        }
        if (!voucher_expire($vouchers)) {
            $this->reject('The vouchers could not be processed.');
        }
        $this->result = ['lines' => ['Voucher(s) marked as expired.']];
    }
}
