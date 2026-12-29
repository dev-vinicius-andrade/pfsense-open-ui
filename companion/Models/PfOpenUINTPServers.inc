<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the time servers of Services > NTP, saved together as that page does.
 */
class PfOpenUINTPServers extends Model {
    public ObjectField $servers;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->servers = new ObjectField(default: [], many: true, delimiter: null, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        $lists = [];
        foreach (['prefer', 'noselect', 'ispool', 'ispeer'] as $name) {
            $lists[$name] = explode(' ', strval(config_get_path("ntpd/$name", '')));
        }
        $servers = [];
        foreach (array_filter(explode(' ', strval(config_get_path('system/timeservers', '')))) as $server) {
            $type = in_array($server, $lists['ispeer']) ? 'peer' : 'server';
            $servers[] = [
                'server' => $server,
                'type' => in_array($server, $lists['ispool']) ? 'pool' : $type,
                'prefer' => in_array($server, $lists['prefer']),
                'noselect' => in_array($server, $lists['noselect']),
            ];
        }
        return ['servers' => $servers];
    }

    public function validate_extra(): void {
        $count = count($this->servers->value);
        if ($count < 1 or $count > 10) {
            self::fail('Between 1 and 10 time servers are needed.');
        }
        $seen = [];
        foreach ($this->servers->value as $row) {
            $server = self::text($row, 'server');
            if (!is_ipaddr($server) and !is_hostname($server)) {
                self::fail('A time server is a host name or an IP address.');
            }
            if (in_array($server, $seen, true)) {
                self::fail('A time server is listed twice.');
            }
            $seen[] = $server;
            if (!in_array(self::text($row, 'type'), ['server', 'pool', 'peer'], true)) {
                self::fail('The type is server, pool or peer.');
            }
        }
    }

    public function _update(): void {
        require_once 'system.inc';
        $names = [];
        $lists = ['prefer' => [], 'noselect' => [], 'ispool' => [], 'ispeer' => []];
        foreach ($this->servers->value as $row) {
            $server = self::text($row, 'server');
            $type = str_ends_with($server, 'pool.ntp.org') ? 'pool' : self::text($row, 'type');
            $names[] = $server;
            if (($row['prefer'] ?? false) === true) {
                $lists['prefer'][] = $server;
            }
            if (($row['noselect'] ?? false) === true and $type !== 'pool') {
                $lists['noselect'][] = $server;
            }
            if ($type !== 'server') {
                $lists["is$type"][] = $server;
            }
        }
        config_set_path('system/timeservers', implode(' ', $names));
        foreach ($lists as $name => $members) {
            if ($members) {
                config_set_path("ntpd/$name", implode(' ', $members));
            } else {
                config_del_path("ntpd/$name");
            }
        }
        pfoui_checked_write(fn () => $this->write_config('Updated NTP time servers'));
        system_ntp_configure();
    }

    /** A trimmed text value of a row, or '' for anything that is not plain text. */
    private static function text(array $row, string $key): string {
        $value = $row[$key] ?? '';
        return (is_string($value) or is_int($value)) ? trim(strval($value)) : '';
    }

    private static function fail(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_INVALID');
    }
}
