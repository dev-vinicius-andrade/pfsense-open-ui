<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\ObjectField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the settings of Services > SNMP. The community strings are write only; an empty value keeps them.
 */
class PfOpenUISNMP extends Model {
    public BooleanField $enable;
    public StringField $pollport;
    public StringField $syslocation;
    public StringField $syscontact;
    public StringField $rocommunity;
    public BooleanField $has_rocommunity;
    public BooleanField $trapenable;
    public StringField $trapserver;
    public StringField $trapserverport;
    public StringField $trapstring;
    public BooleanField $has_trapstring;
    public BooleanField $mibii;
    public BooleanField $netgraph;
    public BooleanField $pf;
    public BooleanField $hostres;
    public BooleanField $bridge;
    public BooleanField $ucd;
    public BooleanField $regex;
    public StringField $ipprotocol;
    public StringField $bindip;
    public ObjectField $bind_choices;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->enable = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->pollport = new StringField(default: '', allow_empty: true);
        $this->syslocation = new StringField(default: '', allow_empty: true);
        $this->syscontact = new StringField(default: '', allow_empty: true);
        $this->rocommunity = new StringField(default: '', allow_empty: true, write_only: true, sensitive: true);
        $this->has_rocommunity = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->trapenable = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->trapserver = new StringField(default: '', allow_empty: true);
        $this->trapserverport = new StringField(default: '', allow_empty: true);
        $this->trapstring = new StringField(default: '', allow_empty: true, write_only: true, sensitive: true);
        $this->has_trapstring = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->mibii = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->netgraph = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->pf = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->hostres = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->bridge = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->ucd = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->regex = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        $this->ipprotocol = new StringField(default: '', allow_empty: true);
        $this->bindip = new StringField(default: [], many: true, delimiter: null, allow_empty: true);
        $this->bind_choices = new ObjectField(default: [], many: true, delimiter: null, allow_empty: true, read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const MODULES = ['mibii', 'netgraph', 'pf', 'hostres', 'bridge', 'ucd', 'regex'];

    public function get_internal(): array {
        require_once 'interfaces.inc';
        $config = config_get_path('snmpd', []);
        $config = is_array($config) ? $config : [];
        $modules = config_get_path('snmpd/modules');
        $choices = [];
        foreach (get_possible_listen_ips(true) as $value => $label) {
            $choices[] = ['value' => strval($value), 'label' => strval($label)];
        }

        $data = [
            'enable' => config_path_enabled('snmpd'),
            'pollport' => strval($config['pollport'] ?? '161'),
            'syslocation' => strval($config['syslocation'] ?? ''),
            'syscontact' => strval($config['syscontact'] ?? ''),
            'has_rocommunity' => !empty($config['rocommunity']),
            'trapenable' => config_path_enabled('snmpd', 'trapenable'),
            'trapserver' => strval($config['trapserver'] ?? ''),
            'trapserverport' => strval($config['trapserverport'] ?? '162'),
            'has_trapstring' => !empty($config['trapstring']),
            'ipprotocol' => strval($config['ipprotocol'] ?? '') ?: 'inet',
            'bindip' => empty($config['bindip']) ? [] : explode(',', $config['bindip']),
            'bind_choices' => $choices,
        ];
        foreach (self::MODULES as $module) {
            $data[$module] = is_array($modules) ? config_path_enabled('snmpd/modules', $module) : true;
        }
        return $data;
    }

    public function validate_extra(): void {
        $unsafe = '/[#$"\r\n]/';
        foreach (['syslocation', 'syscontact', 'rocommunity', 'trapstring'] as $name) {
            if (preg_match($unsafe, strval($this->$name->value))) {
                self::fail("Field `$name` must not contain #, $, quotes or line breaks.");
            }
        }
        if ($this->enable->value) {
            if (!is_port($this->pollport->value, false)) {
                self::fail('Invalid polling port.');
            }
            if ($this->rocommunity->value === '' and empty(config_get_path('snmpd/rocommunity'))) {
                self::fail('A read community string is required.');
            }
        }
        if ($this->trapenable->value) {
            if (!is_hostname($this->trapserver->value) and !is_ipaddr($this->trapserver->value)) {
                self::fail('Invalid trap server.');
            }
            if (!is_port($this->trapserverport->value, false)) {
                self::fail('Invalid trap server port.');
            }
            if ($this->trapstring->value === '' and empty(config_get_path('snmpd/trapstring'))) {
                self::fail('A trap string is required.');
            }
        }
        if (!in_array($this->ipprotocol->value, ['inet', 'inet6', 'inet46', 'inet4'], true)) {
            self::fail('Unknown internet protocol.');
        }
        require_once 'interfaces.inc';
        $allowed = array_merge(['all'], array_map('strval', array_keys(get_possible_listen_ips(true))));
        foreach ($this->bindip->value as $bind) {
            if (!in_array($bind, $allowed, true)) {
                self::fail('Unknown interface to listen on.');
            }
        }
    }

    public function _update(): void {
        require_once 'services.inc';
        foreach (['pollport', 'syslocation', 'syscontact', 'trapserver', 'trapserverport', 'ipprotocol'] as $name) {
            config_set_path("snmpd/$name", $this->$name->value);
        }
        foreach (['rocommunity', 'trapstring'] as $name) {
            if ($this->$name->value !== '') {
                config_set_path("snmpd/$name", $this->$name->value);
            }
        }
        config_set_path('snmpd/enable', $this->enable->value);
        config_set_path('snmpd/trapenable', $this->trapenable->value);
        foreach (self::MODULES as $module) {
            config_set_path("snmpd/modules/$module", $this->$module->value);
        }
        if (empty($this->bindip->value) or in_array('all', $this->bindip->value, true)) {
            config_del_path('snmpd/bindip');
        } else {
            config_set_path('snmpd/bindip', implode(',', $this->bindip->value));
        }
        pfoui_checked_write(fn () => $this->write_config('SNMP settings saved'));
        services_snmpd_configure();
    }

    private static function fail(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_INVALID');
    }
}
