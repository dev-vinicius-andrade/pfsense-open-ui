<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > NTP > Serial GPS.
 */
class PfOpenUINTPGPS extends Model {
    public StringField $type;
    public BooleanField $prefer;
    public StringField $port;
    public StringField $speed;
    public StringField $nmea;
    public StringField $fudge1;
    public StringField $fudge2;
    public StringField $stratum;
    public StringField $refid;
    public StringField $gpsminpoll;
    public StringField $gpsmaxpoll;
    public StringField $initcmd;
    public BooleanField $noselect;
    public BooleanField $flag1;
    public BooleanField $flag2;
    public BooleanField $flag3;
    public BooleanField $flag4;
    public BooleanField $subsec;
    public BooleanField $extstatus;
    public BooleanField $processpgrmf;
    public BooleanField $autobaudinit;
    public BooleanField $autocorrect_initcmd;
    public StringField $ports;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->type = new StringField(default: '', allow_empty: true);
        $this->prefer = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->port = new StringField(default: '', allow_empty: true);
        $this->speed = new StringField(default: '', allow_empty: true);
        $this->nmea = new StringField(default: '', allow_empty: true);
        $this->fudge1 = new StringField(default: '', allow_empty: true);
        $this->fudge2 = new StringField(default: '', allow_empty: true);
        $this->stratum = new StringField(default: '', allow_empty: true);
        $this->refid = new StringField(default: '', allow_empty: true);
        $this->gpsminpoll = new StringField(default: '', allow_empty: true);
        $this->gpsmaxpoll = new StringField(default: '', allow_empty: true);
        $this->initcmd = new StringField(default: '', allow_empty: true, maximum_length: 4096);
        $this->noselect = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag1 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag2 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag3 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->flag4 = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->subsec = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->extstatus = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->processpgrmf = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->autobaudinit = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->autocorrect_initcmd = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->ports = new StringField(default: [], many: true, delimiter: null, allow_empty: true, read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const BOOLS = [
        'noselect', 'flag1', 'flag2', 'flag3', 'flag4', 'subsec', 'extstatus', 'processpgrmf', 'autobaudinit',
        'autocorrect_initcmd',
    ];
    private const TEXTS = ['port', 'speed', 'fudge1', 'fudge2', 'stratum', 'refid'];
    private const TYPES = ['Custom', 'Default', 'Generic', 'Garmin', 'MediaTek', 'SiRF', 'U-Blox', 'SureGPS'];

    public function get_internal(): array {
        $config = config_get_path('ntpd/gps', []);
        $config = is_array($config) ? $config : [];
        $data = [
            'type' => strval($config['type'] ?? '') ?: 'Default',
            # Stored the other way round: a set value means "do not prefer".
            'prefer' => empty($config['prefer']),
            'nmea' => strval($config['nmea'] ?? '0'),
            'gpsminpoll' => strval($config['gpsminpoll'] ?? ''),
            'gpsmaxpoll' => strval($config['gpsmaxpoll'] ?? ''),
            'initcmd' => strval(base64_decode(strval($config['initcmd'] ?? ''))),
            'ports' => self::port_list(),
        ];
        foreach (self::TEXTS as $name) {
            $data[$name] = strval($config[$name] ?? '');
        }
        foreach (self::BOOLS as $name) {
            $data[$name] = !empty($config[$name]);
        }
        return $data;
    }

    public function validate_extra(): void {
        if (!in_array($this->type->value, self::TYPES, true)) {
            self::fail('Unknown GPS type.');
        }
        if (!in_array($this->speed->value, ['', '0', '16', '32', '48', '64', '80', 'autoset', 'autoalways'], true)) {
            self::fail('Unknown serial speed.');
        }
        if (!ctype_digit($this->nmea->value) or intval($this->nmea->value) > 15) {
            self::fail('Unknown NMEA sentence selection.');
        }
        self::clock_ok(
            $this->port->value,
            strval(config_get_path('ntpd/gps/port', '')),
            [$this->fudge1->value, $this->fudge2->value],
            $this->stratum->value,
            $this->refid->value,
        );
        self::poll_ok($this->gpsminpoll->value, $this->gpsmaxpoll->value);
    }

    /** Adds `$`, the checksum and the line end to each command, like the pfSense page. */
    private static function correct(string $commands): string {
        $result = '';
        foreach (preg_split('/\s+/', $commands, -1, PREG_SPLIT_NO_EMPTY) as $line) {
            $begin = $line[0] === '$' ? 1 : 0;
            $star = strrpos($line, '*');
            $body = substr($line, $begin, ($star === false ? strlen($line) : $star) - $begin);
            $sum = 0;
            for ($i = 0; $i < strlen($body); $i++) {
                $sum ^= ord($body[$i]);
            }
            $result .= '$' . $body . '*' . strtoupper(str_pad(dechex($sum), 2, '0', STR_PAD_LEFT)) . "\r\n";
        }
        return $result;
    }

    /** The sentences the commands turn on, which pfSense stores next to them. */
    private static function sentences(string $commands): array {
        $set = [];
        $mtk = [1 => 'GPGLL', 'GPRMC', 'GPVTG', 'GPGGA', 'GPGSA', 'GPGSV', 'GPGRS', 'GPGST'];
        $sirf = ['GPGGA', 'GPGLL', 'GPGSA', 'GPGSV', 'GPRMC', 'GPVTG'];
        foreach (preg_split('/\s+/', $commands, -1, PREG_SPLIT_NO_EMPTY) as $line) {
            $part = preg_split('/[,\*]+/', $line);
            if ($part[0] === '$PUBX' and ($part[1] ?? '') === '40' and !empty($part[4])) {
                $set['GP' . ($part[2] ?? '')] = 1;
            } elseif ($part[0] === '$PGRMO' and ($part[2] ?? '') === '1') {
                $set[$part[1]] = 1;
            } elseif ($part[0] === '$PMTK314') {
                foreach ($mtk as $index => $name) {
                    if (!empty($part[$index])) {
                        $set[$name] = 1;
                    }
                }
            } elseif ($part[0] === '$PSRF103' and !(int) ($part[2] ?? 0) and (int) ($part[3] ?? 0)) {
                $name = $sirf[(int) ($part[1] ?? -1)] ?? null;
                if ($name) {
                    $set[$name] = 1;
                }
            }
        }
        return $set;
    }

    public function _update(): void {
        require_once 'system.inc';
        if (!is_array(config_get_path('ntpd/gps'))) {
            config_set_path('ntpd/gps', []);
        }
        config_set_path('ntpd/gps/type', $this->type->value);
        foreach (self::TEXTS as $name) {
            self::store("ntpd/gps/$name", $this->$name->value);
        }
        foreach (self::BOOLS as $name) {
            self::store("ntpd/gps/$name", $this->$name->value ? 'yes' : '');
        }
        self::store('ntpd/gps/prefer', $this->prefer->value ? '' : 'on');
        config_set_path('ntpd/gps/nmea', $this->nmea->value);
        config_set_path('ntpd/gps/gpsminpoll', $this->gpsminpoll->value);
        config_set_path('ntpd/gps/gpsmaxpoll', $this->gpsmaxpoll->value);

        $commands = $this->initcmd->value;
        if ($commands !== '') {
            if ($this->autocorrect_initcmd->value) {
                $commands = self::correct($commands);
            }
            config_set_path('ntpd/gps/initcmd', base64_encode($commands));
            config_set_path('ntpd/gps/nmeaset', self::sentences($commands));
        } else {
            config_del_path('ntpd/gps/initcmd');
            config_del_path('ntpd/gps/nmeaset');
        }
        pfoui_checked_write(fn () => $this->write_config('Updated NTP GPS Settings'));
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
