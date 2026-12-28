<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the general settings of the DNS Forwarder, saved by the same function as Services > DNS Forwarder.
 */
class PfOpenUIDNSForwarder extends Model {
    private const FLAGS = [
        'enable', 'regdhcp', 'regdhcpstatic', 'dhcpfirst', 'no_system_dns', 'strict_order', 'domain_needed',
        'no_private_reverse', 'strictbind',
    ];
    private const DHCP_FLAGS = ['regdhcp', 'regdhcpstatic', 'dhcpfirst'];

    public BooleanField $enable;
    public BooleanField $regdhcp;
    public BooleanField $regdhcpstatic;
    public BooleanField $dhcpfirst;
    public BooleanField $no_system_dns;
    public BooleanField $strict_order;
    public BooleanField $domain_needed;
    public BooleanField $no_private_reverse;
    public BooleanField $strictbind;
    public StringField $port;
    public StringField $interface;
    public StringField $custom_options;
    public BooleanField $dhcp_registration;
    public StringField $available_interfaces;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        foreach (self::FLAGS as $flag) {
            $this->$flag = new BooleanField(default: false, indicates_true: true, indicates_false: false);
        }
        $this->port = new StringField(default: '', allow_empty: true, help_text: 'Empty uses port 53.');
        $this->interface = new StringField(
            default: [],
            allow_empty: true,
            many: true,
            delimiter: null,
            help_text: 'Addresses to answer on, from `available_interfaces`. Empty answers on all.',
        );
        $this->custom_options = new StringField(default: '', allow_empty: true, maximum_length: 65536);
        $this->dhcp_registration = new BooleanField(
            default: false,
            indicates_true: true,
            indicates_false: false,
            read_only: true,
            help_text: 'Whether the DHCP backend can register names; without it those three settings stay off.',
        );
        $this->available_interfaces = new StringField(
            default: [],
            allow_empty: true,
            many: true,
            delimiter: null,
            read_only: true,
            help_text: 'Choices for `interface`, as `value|description`.',
        );

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private static function load_pfsense(): void {
        require_once '/usr/local/pfSense/include/www/services_dnsmasq.inc';
    }

    public function get_internal(): array {
        self::load_pfsense();

        $internal = ['enable' => config_path_enabled('dnsmasq')];
        foreach (array_slice(self::FLAGS, 1) as $flag) {
            $internal[$flag] = config_path_enabled('dnsmasq', $flag);
        }
        $internal['port'] = (string) config_get_path('dnsmasq/port', '');
        $internal['interface'] = array_values(array_filter(explode(',', config_get_path('dnsmasq/interface', ''))));
        $internal['custom_options'] = (string) base64_decode(config_get_path('dnsmasq/custom_options', ''));
        $internal['dhcp_registration'] = dhcp_is_backend('isc');
        $internal['available_interfaces'] = [];
        foreach (get_possible_listen_ips(true) as $value => $description) {
            $internal['available_interfaces'][] = "$value|$description";
        }

        return $internal;
    }

    public function validate_port(string $port): string {
        self::load_pfsense();
        if ($port !== '' and !is_port($port)) {
            throw new ValidationError(message: 'A valid port number must be specified.',
                response_id: 'PFOPENUI_DNS_FORWARDER_BAD_PORT');
        }

        return $port;
    }

    public function validate_interface(string $interface): string {
        self::load_pfsense();
        if (!array_key_exists($interface, get_possible_listen_ips(true))) {
            throw new ValidationError(message: 'Unknown interface for the DNS Forwarder.',
                response_id: 'PFOPENUI_DNS_FORWARDER_BAD_INTERFACE');
        }

        return $interface;
    }

    public function validate_custom_options(string $options): string {
        if (preg_match('/[^\P{Cc}\r\n\t]/u', $options) !== 0) {
            throw new ValidationError(message: 'Custom options contain invalid characters.',
                response_id: 'PFOPENUI_DNS_FORWARDER_BAD_OPTIONS');
        }

        return $options;
    }

    public function _update(): void {
        self::load_pfsense();

        # pfSense's function reads a form: an unchecked box is a missing key.
        $post = [];
        foreach (self::FLAGS as $flag) {
            if (in_array($flag, self::DHCP_FLAGS) and !dhcp_is_backend('isc')) {
                continue;
            }
            if ($this->$flag->value) {
                $post[$flag] = 'yes';
            }
        }
        $post['port'] = $this->port->value;
        $post['custom_options'] = $this->custom_options->value;
        if ($this->interface->value) {
            $post['interface'] = array_values($this->interface->value);
        }

        $result = saveDNSMasqConfig($post);
        if (!empty($result['input_errors'])) {
            throw new ValidationError(
                message: implode(' ', $result['input_errors']),
                response_id: 'PFOPENUI_DNS_FORWARDER_REFUSED',
            );
        }
    }
}
