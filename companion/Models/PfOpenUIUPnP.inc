<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the settings of Services > UPnP IGD & PCP (miniupnpd).
 */
class PfOpenUIUPnP extends Model {
    public BooleanField $enable;
    public BooleanField $enable_upnp;
    public BooleanField $enable_natpmp;
    public BooleanField $enable_stun;
    public BooleanField $logpackets;
    public BooleanField $sysuptime;
    public BooleanField $permdefault;
    public StringField $ext_iface;
    public StringField $stun_host;
    public StringField $stun_port;
    public StringField $overridewanip;
    public StringField $download;
    public StringField $upload;
    public StringField $upnpqueue;
    public StringField $presentationurl;
    public StringField $modelnumber;
    public StringField $iface_array;
    public StringField $rules;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->enable = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->enable_upnp = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->enable_natpmp = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->enable_stun = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->logpackets = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->sysuptime = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->permdefault = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->ext_iface = new StringField(default: '', allow_empty: true);
        $this->stun_host = new StringField(default: '', allow_empty: true);
        $this->stun_port = new StringField(default: '', allow_empty: true);
        $this->overridewanip = new StringField(default: '', allow_empty: true);
        $this->download = new StringField(default: '', allow_empty: true);
        $this->upload = new StringField(default: '', allow_empty: true);
        $this->upnpqueue = new StringField(default: '', allow_empty: true);
        $this->presentationurl = new StringField(default: '', allow_empty: true);
        $this->modelnumber = new StringField(default: '', allow_empty: true);
        $this->iface_array = new StringField(default: [], many: true, delimiter: null, allow_empty: true);
        $this->rules = new StringField(default: [], many: true, delimiter: null, allow_empty: true, maximum_length: 128);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const PATH = 'installedpackages/miniupnpd/config/0';
    private const BOOLS = ['enable', 'enable_upnp', 'enable_natpmp', 'enable_stun', 'logpackets', 'sysuptime', 'permdefault'];
    private const TEXTS = [
        'ext_iface', 'stun_host', 'stun_port', 'overridewanip', 'download', 'upload', 'upnpqueue', 'presentationurl',
        'modelnumber',
    ];

    public function get_internal(): array {
        $config = config_get_path(self::PATH, []);
        $config = is_array($config) ? $config : [];
        $data = [];
        foreach (self::BOOLS as $name) {
            $data[$name] = ($config[$name] ?? '') === 'on';
        }
        foreach (self::TEXTS as $name) {
            $data[$name] = strval($config[$name] ?? '');
        }
        $data['ext_iface'] = $data['ext_iface'] ?: 'wan';
        $data['iface_array'] = empty($config['iface_array']) ? ['lan'] : explode(',', $config['iface_array']);
        $data['rules'] = [];
        foreach (is_array($config['row'] ?? null) ? $config['row'] : [] as $row) {
            if (!empty($row['permuser'])) {
                $data['rules'][] = $row['permuser'];
            }
        }
        return $data;
    }

    private static function include_package(): void {
        if (!file_exists('/usr/local/pkg/miniupnpd.inc')) {
            throw new ServerError(message: 'miniupnpd is not installed.', response_id: 'PFOPENUI_UPNP_MISSING');
        }
        require_once 'services.inc';
        require_once '/usr/local/pkg/miniupnpd.inc';
    }

    public function validate_extra(): void {
        self::include_package();
        if ($this->enable->value and !$this->enable_upnp->value and !$this->enable_natpmp->value) {
            self::fail('Allow UPnP IGD or PCP/NAT-PMP.');
        }
        $interfaces = get_configured_interface_with_descr();
        if (!array_key_exists($this->ext_iface->value, $interfaces)) {
            self::fail('Unknown external interface.');
        }
        if ($this->enable->value and empty($this->iface_array->value)) {
            self::fail('Select at least one internal interface.');
        }
        foreach ($this->iface_array->value as $iface) {
            if (!array_key_exists($iface, $interfaces) and $iface !== 'lo0') {
                self::fail('Unknown internal interface.');
            }
            if ($iface === 'wan' or $iface === $this->ext_iface->value) {
                self::fail('The external interface and WAN cannot be internal interfaces.');
            }
        }
        if ($this->overridewanip->value !== '' and !is_ipaddr($this->overridewanip->value)) {
            self::fail('The override WAN address must be an IP address.');
        }
        $download = $this->download->value;
        $upload = $this->upload->value;
        if (($download === '') !== ($upload === '')) {
            self::fail('Fill in both the download and the upload speed.');
        }
        foreach ([$download, $upload] as $speed) {
            if ($speed !== '' and (!ctype_digit($speed) or intval($speed) <= 0)) {
                self::fail('Speeds are whole numbers above 0.');
            }
        }
        $queue = $this->upnpqueue->value;
        if ($queue !== '' and (!preg_match('/^[A-Za-z0-9_-]+$/D', $queue) or !upnp_validate_queue($queue))) {
            self::fail('Unknown traffic shaping queue.');
        }
        if ($this->enable_stun->value) {
            $host = $this->stun_host->value;
            if (!is_ipaddrv4($host) and !is_hostname($host)) {
                self::fail('A valid STUN server is required.');
            }
            if ($this->stun_port->value !== '' and !is_port($this->stun_port->value)) {
                self::fail('Invalid STUN port.');
            }
        }
        # These two are copied into miniupnpd.conf, one setting per line.
        if (!preg_match('/^[^\s"\\]*$/D', $this->presentationurl->value)) {
            self::fail('The presentation URL must not contain spaces or quotes.');
        }
        if (!preg_match('/^[A-Za-z0-9 ._-]*$/D', $this->modelnumber->value)) {
            self::fail('The model number may hold letters, digits, spaces, dots, dashes and underscores.');
        }
        foreach ($this->rules->value as $rule) {
            $pattern = '#^(allow|deny) (\d{1,5}(?:-\d{1,5})?) ([0-9.]+(?:/\d{1,2})?) (\d{1,5}(?:-\d{1,5})?)$#D';
            $valid = preg_match($pattern, $rule, $m)
                && upnp_validate_port($m[2]) && upnp_validate_port($m[4]) && upnp_validate_ip($m[3], true);
            if (!$valid) {
                self::fail('Rules read: allow|deny external-port(s) address[/bits] internal-port(s).');
            }
        }
    }

    public function _update(): void {
        self::include_package();
        $config = config_get_path(self::PATH, []);
        $config = is_array($config) ? $config : [];
        foreach (self::BOOLS as $name) {
            $config[$name] = $this->$name->value ? 'on' : '';
        }
        foreach (self::TEXTS as $name) {
            $config[$name] = $this->$name->value;
        }
        $config['iface_array'] = implode(',', $this->iface_array->value);
        $config['row'] = array_map(fn($rule) => ['permuser' => $rule], $this->rules->value);
        config_set_path(self::PATH, $config);
        pfoui_checked_write(fn () => $this->write_config('UPnP IGD & PCP: saved settings'));
        sync_package_miniupnpd();
    }

    private static function fail(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_INVALID');
    }
}
