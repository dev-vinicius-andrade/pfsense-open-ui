<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > IGMP Proxy. `entries` is the whole list.
 */
class PfOpenUIIGMPProxy extends Model {
    public BooleanField $enable;
    public BooleanField $verbose;
    public ObjectField $entries;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->enable = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->verbose = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->entries = new ObjectField(default: [], many: true, delimiter: null, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        $entries = [];
        foreach (config_get_path('igmpproxy/igmpentry', []) as $entry) {
            $entries[] = [
                'ifname' => strval($entry['ifname'] ?? ''),
                'type' => strval($entry['type'] ?? ''),
                'threshold' => strval($entry['threshold'] ?? ''),
                'address' => array_values(array_filter(explode(' ', strval($entry['address'] ?? '')))),
                'descr' => strval($entry['descr'] ?? ''),
            ];
        }
        return [
            'enable' => config_path_enabled('igmpproxy'),
            'verbose' => config_path_enabled('syslog', 'igmpxverbose'),
            'entries' => $entries,
        ];
    }

    private function rows(): array {
        $rows = [];
        foreach ($this->entries->value as $entry) {
            $address = $entry['address'] ?? [];
            $rows[] = [
                'ifname' => self::text($entry, 'ifname'),
                'type' => self::text($entry, 'type'),
                'threshold' => self::text($entry, 'threshold'),
                'address' => implode(' ', is_array($address) ? array_filter($address, 'is_string') : []),
                'descr' => self::text($entry, 'descr'),
            ];
        }
        return $rows;
    }

    public function validate_extra(): void {
        $interfaces = get_configured_interface_with_descr();
        $types = [];
        foreach ($this->rows() as $row) {
            $name = $row['ifname'];
            if (!array_key_exists($name, $interfaces) or empty(config_get_path("interfaces/$name/ipaddr"))) {
                self::fail('Every entry needs an interface with an IPv4 address.');
            }
            if ($row['type'] !== 'upstream' and $row['type'] !== 'downstream') {
                self::fail('The type is upstream or downstream.');
            }
            $types[] = $row['type'];
            $threshold = $row['threshold'];
            if ($threshold !== '' and (!is_numeric($threshold) or $threshold < -1 or $threshold > 256)) {
                self::fail('The threshold is between -1 and 256.');
            }
            foreach (array_filter(explode(' ', $row['address'])) as $network) {
                if (!is_subnetv4($network)) {
                    self::fail('Networks are IPv4 addresses with a prefix, like 10.0.0.0/8.');
                }
            }
        }
        if (count(array_keys($types, 'upstream')) > 1) {
            self::fail('Only one upstream interface can be configured.');
        }
        if ($this->enable->value and (!in_array('upstream', $types) or !in_array('downstream', $types))) {
            self::fail('At least one upstream and one downstream interface must be added.');
        }
    }

    public function _update(): void {
        require_once 'services.inc';
        if ($this->enable->value) {
            config_set_path('igmpproxy/enable', true);
        } else {
            config_del_path('igmpproxy/enable');
        }
        config_set_path('igmpproxy/igmpentry', $this->rows());
        config_set_path('syslog/igmpxverbose', $this->verbose->value);
        pfoui_checked_write(fn () => $this->write_config('IGMP Proxy settings saved'));
        services_igmpproxy_configure();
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
