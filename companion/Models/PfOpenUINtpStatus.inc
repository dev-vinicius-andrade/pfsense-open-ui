<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > NTP. */
class PfOpenUINtpStatus extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const STATUS = [
        '*' => 'Active Peer', '+' => 'Candidate', 'o' => 'PPS Peer', '#' => 'Selected', '.' => 'Excess Peer',
        'x' => 'False Ticker', '-' => 'Outlier',
    ];

    protected function state(): array {
        $allow = !config_path_enabled('ntpd', 'noquery');
        foreach ($this->section('ntpd/restrictions/row') as $row) {
            $network = "{$row['acl_network']}/{$row['mask']}";
            if (ip_in_subnet('127.0.0.1', $network) || ip_in_subnet('::1', $network)) {
                $allow = !isset($row['noquery']);
            }
        }
        $enabled = config_get_path('ntpd/enable') !== 'disabled';
        $peers = [];
        if ($allow && $enabled) {
            $version = config_path_enabled('system', 'ipv6allow') ? '' : ' -4';
            exec('/usr/local/sbin/ntpq -pnw' . $version . ' | /usr/bin/tail +3 | /usr/bin/awk -v RS= ' .
                "'{gsub(/\\n[[:space:]][[:space:]]+/,\" \")}1'", $lines);
            foreach ((array) $lines as $line) {
                $info = preg_split('/\s+/', substr($line, 1));
                if (count($info) < 10) {
                    continue;
                }
                [$server, $refid, $stratum, $type, $when, $poll, $reach, $delay, $offset, $jitter] = $info;
                $status = self::STATUS[$line[0]] ?? ($refid === '.POOL.' ? 'Pool Placeholder' : 'Unreach/Pending');
                $peers[] = compact('status', 'server', 'refid', 'stratum', 'type', 'when', 'poll', 'reach', 'delay',
                    'offset', 'jitter');
            }
        }
        return ['enabled' => $enabled, 'queries_allowed' => $allow, 'peers' => $peers,
            'gps' => $allow && $enabled ? $this->gps() : null];
    }

    /** The position of a GPS reference clock, from the last NMEA sentence ntpd read. */
    private function gps(): ?array {
        $version = config_path_enabled('system', 'ipv6allow') ? '' : ' -4';
        exec('/usr/local/sbin/ntpq -c clockvar' . $version, $lines);
        // sentence => [latitude field, longitude field, fix field, altitude field, satellites field]
        $layouts = [
            '$GPRMC' => [3, 5, 2, null, null], '$GPGGA' => [2, 4, 6, 9, 7],
            '$GPGLL' => [1, 3, 6, null, null], '$PGRMF' => [6, 8, 11, null, null],
        ];
        $gps = null;
        foreach ((array) $lines as $line) {
            if (!str_starts_with($line, 'timecode=')) {
                continue;
            }
            $sentence = explode('"', $line)[1] ?? '';
            $layout = $layouts[substr($sentence, 0, 6)] ?? null;
            if ($layout === null) {
                continue;
            }
            [$lat, $lon, $fix, $altitude, $satellites] = $layout;
            $f = preg_split('/[,*]/', $sentence);
            $degrees = fn (string $value, int $digits) => (float) substr($value, 0, $digits) + (float) substr($value, $digits) / 60;
            $gps = [
                'ok' => !in_array($f[$fix] ?? '', ['', '0', 'V'], true),
                'latitude' => round($degrees($f[$lat] ?? '', 2) * (($f[$lat + 1] ?? '') === 'S' ? -1 : 1), 6),
                'longitude' => round($degrees($f[$lon] ?? '', 3) * (($f[$lon + 1] ?? '') === 'W' ? -1 : 1), 6),
                'altitude' => $altitude === null ? '' : trim(($f[$altitude] ?? '') . ' ' . ($f[$altitude + 1] ?? '')),
                'satellites' => $satellites === null ? '' : (string) ($f[$satellites] ?? ''),
            ];
        }
        return $gps;
    }
}
