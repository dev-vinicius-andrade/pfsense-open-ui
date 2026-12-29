<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > NTP > PPS.
 */
class PfOpenUINTPPPS extends Model {
    public StringField $port;
    public StringField $fudge1;
    public StringField $stratum;
    public StringField $refid;
    public StringField $ppsminpoll;
    public StringField $ppsmaxpoll;
    public BooleanField $noselect;
    public BooleanField $flag2;
    public BooleanField $flag3;
    public BooleanField $flag4;
    public StringField $ports;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->port = new StringField(default: '', allow_empty: true);
        $this->fudge1 = new StringField(default: '', allow_empty: true);
        $this->stratum = new StringField(default: '', allow_empty: true);
        $this->refid = new StringField(default: '', allow_empty: true);
        $this->ppsminpoll = new StringField(default: '', allow_empty: true);
        $this->ppsmaxpoll = new StringField(default: '', allow_empty: true);
        $this->noselect = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag2 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag3 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag4 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->ports = new StringField(default: [], many: true, delimiter: null, allow_empty: true, read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const BOOLS = ['noselect', 'flag2', 'flag3', 'flag4'];
    private const TEXTS = ['port', 'fudge1', 'stratum', 'refid', 'ppsminpoll', 'ppsmaxpoll'];

    public function get_internal(): array {
        $config = config_get_path('ntpd/pps', []);
        $config = is_array($config) ? $config : [];
        $data = ['ports' => self::port_list()];
        foreach (self::TEXTS as $name) {
            $data[$name] = strval($config[$name] ?? '');
        }
        foreach (self::BOOLS as $name) {
            $data[$name] = !empty($config[$name]);
        }
        return $data;
    }

    public function validate_extra(): void {
        self::clock_ok(
            $this->port->value,
            strval(config_get_path('ntpd/pps/port', '')),
            [$this->fudge1->value],
            $this->stratum->value,
            $this->refid->value,
        );
        self::poll_ok($this->ppsminpoll->value, $this->ppsmaxpoll->value);
    }

    public function _update(): void {
        require_once 'system.inc';
        if (!is_array(config_get_path('ntpd/pps'))) {
            config_set_path('ntpd/pps', []);
        }
        foreach (self::TEXTS as $name) {
            self::store("ntpd/pps/$name", $this->$name->value);
        }
        foreach (self::BOOLS as $name) {
            self::store("ntpd/pps/$name", $this->$name->value ? 'yes' : '');
        }
        pfoui_checked_write(fn () => $this->write_config('Updated NTP PPS Settings'));
        system_ntp_configure();
    }

    private static function poll_ok(string $min, string $max): void {
        require_once 'system.inc';
        $values = array_map('strval', array_keys(system_ntp_poll_values()));
        if (!in_array($min, $values, true) or !in_array($max, $values, true)) {
            self::fail('Unknown poll interval.');
        }
        if (is_numeric($min) and is_numeric($max) and intval($min) > intval($max)) {
            self::fail('The minimum poll interval is higher than the maximum.');
        }
    }

    private static function clock_ok(string $port, string $current, array $fudges, string $stratum, string $refid): void {
        require_once 'interfaces.inc';
        if ($port !== '' and $port !== $current and !array_key_exists($port, get_serial_ports(true))) {
            self::fail('The serial port does not exist.');
        }
        foreach ($fudges as $fudge) {
            if ($fudge !== '' and !is_numeric($fudge)) {
                self::fail('Fudge times are numbers.');
            }
        }
        if ($stratum !== '' and (!ctype_digit($stratum) or intval($stratum) > 15)) {
            self::fail('The stratum is a whole number from 0 to 15.');
        }
        # The clock ID is copied into ntpd.conf.
        if (!preg_match('/^[\x21-\x7e]{0,4}$/D', $refid)) {
            self::fail('The clock ID is at most 4 printable characters without spaces.');
        }
    }

    private static function port_list(): array {
        require_once 'interfaces.inc';
        return array_values(get_serial_ports(true));
    }

    private static function store(string $path, string $value): void {
        if ($value === '') {
            config_del_path($path);
        } else {
            config_set_path($path, $value);
        }
    }

    private static function fail(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_INVALID');
    }
}
