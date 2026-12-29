<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > NTP > ACLs: the default restrictions and the list of networks.
 */
class PfOpenUINTPACL extends Model {
    public BooleanField $kod;
    public BooleanField $nomodify;
    public BooleanField $noquery;
    public BooleanField $noserve;
    public BooleanField $nopeer;
    public BooleanField $notrap;
    public ObjectField $networks;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->kod = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->nomodify = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->noquery = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->noserve = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->nopeer = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->notrap = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->networks = new ObjectField(default: [], many: true, delimiter: null, allow_empty: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const FLAGS = ['kod', 'nomodify', 'noquery', 'noserve', 'nopeer', 'notrap'];
    /** pfSense stores these the other way round: a set value turns the restriction off. */
    private const INVERTED = ['kod', 'nomodify', 'nopeer', 'notrap'];

    public function get_internal(): array {
        $data = [];
        foreach (self::FLAGS as $flag) {
            $set = !empty(config_get_path("ntpd/$flag"));
            $data[$flag] = in_array($flag, self::INVERTED) ? !$set : $set;
        }
        $data['networks'] = [];
        foreach (config_get_path('ntpd/restrictions/row', []) as $row) {
            if (empty($row['acl_network'])) {
                continue;
            }
            $entry = ['network' => strval($row['acl_network']), 'mask' => strval($row['mask'] ?? '')];
            foreach (self::FLAGS as $flag) {
                $entry[$flag] = !empty($row[$flag]);
            }
            $data['networks'][] = $entry;
        }
        return $data;
    }

    public function validate_extra(): void {
        foreach ($this->networks->value as $row) {
            $network = self::text($row, 'network');
            $subnet = $network . '/' . self::text($row, 'mask');
            if (!is_ipaddr($network) or !(is_ipaddrv4($network) ? is_subnetv4($subnet) : is_subnetv6($subnet))) {
                self::fail('Every network needs an IP address and a matching prefix length.');
            }
        }
    }

    public function _update(): void {
        require_once 'system.inc';
        foreach (self::FLAGS as $flag) {
            if ($this->$flag->value !== in_array($flag, self::INVERTED)) {
                config_set_path("ntpd/$flag", 'on');
            } else {
                config_del_path("ntpd/$flag");
            }
        }
        $rows = [];
        foreach ($this->networks->value as $row) {
            $entry = ['acl_network' => self::text($row, 'network'), 'mask' => self::text($row, 'mask')];
            foreach (self::FLAGS as $flag) {
                if (($row[$flag] ?? false) === true) {
                    $entry[$flag] = 'yes';
                }
            }
            $rows[] = $entry;
        }
        config_set_path('ntpd/restrictions/row', $rows);
        pfoui_checked_write(fn () => $this->write_config('Updated NTP ACL Settings'));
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
