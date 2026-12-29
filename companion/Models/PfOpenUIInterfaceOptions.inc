<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once 'RESTAPI/autoloader.inc';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/**
 * pfsense-open-ui: interface settings of Interfaces > [name] that the REST API has no field for, or loses on every
 * save (it writes the whole interface again, and drops on/off values that depend on the address type).
 *
 * PATCH `input`: {id?, if?, base?, options?}. `base` is the body the REST API's interface model takes; it is saved
 * through that model (creating the interface when `id` is absent), then `options` are written on top. Options that
 * are not sent keep their stored value, so secrets and settings the client never saw survive the save.
 */
class PfOpenUIInterfaceOptions extends Model {
    use PfOpenUIJsonTrait;

    /** key => [address type it belongs to, kind] */
    private const OPTIONS = [
        'dhcphostname' => ['dhcp', 'hostname'],
        'alias-address' => ['dhcp', 'ipv4'],
        'alias-subnet' => ['dhcp', 'bits'],
        'dhcprejectfrom' => ['dhcp', 'ipv4list'],
        'dhcpvlanenable' => ['dhcp', 'flag'],
        'dhcpcvpt' => ['dhcp', 'priority'],
        'adv_dhcp_config_advanced' => ['dhcp', 'yes'],
        'adv_dhcp_pt_timeout' => ['dhcp', 'number'],
        'adv_dhcp_pt_retry' => ['dhcp', 'number'],
        'adv_dhcp_pt_select_timeout' => ['dhcp', 'number'],
        'adv_dhcp_pt_reboot' => ['dhcp', 'number'],
        'adv_dhcp_pt_backoff_cutoff' => ['dhcp', 'number'],
        'adv_dhcp_pt_initial_interval' => ['dhcp', 'number'],
        'adv_dhcp_pt_values' => ['dhcp', 'text'],
        'adv_dhcp_send_options' => ['dhcp', 'text'],
        'adv_dhcp_request_options' => ['dhcp', 'text'],
        'adv_dhcp_required_options' => ['dhcp', 'text'],
        'adv_dhcp_option_modifiers' => ['dhcp', 'text'],
        'adv_dhcp_config_file_override' => ['dhcp', 'yes'],
        'adv_dhcp_config_file_override_path' => ['dhcp', 'path'],
        'dhcp6-duid' => ['dhcp6', 'duid'],
        'dhcp6-ia-pd-len' => ['dhcp6', 'pdlen'],
        'dhcp6-ia-pd-send-hint' => ['dhcp6', 'flag'],
        'dhcp6prefixonly' => ['dhcp6', 'flag'],
        'dhcp6usev4iface' => ['dhcp6', 'flag'],
        'dhcp6withoutra' => ['dhcp6', 'flag'],
        'dhcp6vlanenable' => ['dhcp6', 'flag'],
        'dhcp6cvpt' => ['dhcp6', 'priority'],
        'adv_dhcp6_config_advanced' => ['dhcp6', 'yes'],
        'adv_dhcp6_config_file_override' => ['dhcp6', 'yes'],
        'adv_dhcp6_config_file_override_path' => ['dhcp6', 'path'],
        'adv_dhcp6_interface_statement_send_options' => ['dhcp6', 'text'],
        'adv_dhcp6_interface_statement_request_options' => ['dhcp6', 'text'],
        'adv_dhcp6_interface_statement_information_only_enable' => ['dhcp6', 'yes'],
        'adv_dhcp6_interface_statement_script' => ['dhcp6', 'path'],
        'adv_dhcp6_id_assoc_statement_address_enable' => ['dhcp6', 'yes'],
        'adv_dhcp6_id_assoc_statement_address' => ['dhcp6', 'text'],
        'adv_dhcp6_id_assoc_statement_address_id' => ['dhcp6', 'number'],
        'adv_dhcp6_id_assoc_statement_address_pltime' => ['dhcp6', 'text'],
        'adv_dhcp6_id_assoc_statement_address_vltime' => ['dhcp6', 'text'],
        'adv_dhcp6_id_assoc_statement_prefix_enable' => ['dhcp6', 'yes'],
        'adv_dhcp6_id_assoc_statement_prefix' => ['dhcp6', 'text'],
        'adv_dhcp6_id_assoc_statement_prefix_id' => ['dhcp6', 'number'],
        'adv_dhcp6_id_assoc_statement_prefix_pltime' => ['dhcp6', 'text'],
        'adv_dhcp6_id_assoc_statement_prefix_vltime' => ['dhcp6', 'text'],
        'adv_dhcp6_prefix_interface_statement_sla_id' => ['dhcp6', 'number'],
        'adv_dhcp6_prefix_interface_statement_sla_len' => ['dhcp6', 'number'],
        'adv_dhcp6_prefix_selected_interface' => ['dhcp6', 'text'],
        'adv_dhcp6_authentication_statement_authname' => ['dhcp6', 'text'],
        'adv_dhcp6_authentication_statement_protocol' => ['dhcp6', 'text'],
        'adv_dhcp6_authentication_statement_algorithm' => ['dhcp6', 'text'],
        'adv_dhcp6_authentication_statement_rdm' => ['dhcp6', 'text'],
        'adv_dhcp6_key_info_statement_keyname' => ['dhcp6', 'text'],
        'adv_dhcp6_key_info_statement_realm' => ['dhcp6', 'text'],
        'adv_dhcp6_key_info_statement_keyid' => ['dhcp6', 'text'],
        'adv_dhcp6_key_info_statement_secret' => ['dhcp6', 'secret'],
        'adv_dhcp6_key_info_statement_expire' => ['dhcp6', 'text'],
        'ipv6usev4iface' => ['staticv6', 'flag'],
        'slaacusev4iface' => ['slaac', 'flag'],
        'track6-prefix-id' => ['track6', 'hex'],
    ];

    /** The interface the last save wrote, answered so a new one can be opened. */
    private string $saved_id = '';

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    protected function state(): array {
        $interfaces = [];
        foreach ($this->section('interfaces') as $id => $config) {
            $values = [];
            $secrets = [];
            foreach (self::OPTIONS as $key => [, $kind]) {
                $stored = $config[$key] ?? null;
                if ($kind === 'secret') {
                    $secrets[$key] = !empty($stored);
                } elseif ($kind === 'flag') {
                    $values[$key] = isset($config[$key]) && $stored !== false;
                } elseif ($kind === 'yes') {
                    $values[$key] = !empty($stored);
                } elseif ($kind === 'hex') {
                    $values[$key] = sprintf('%x', (int) $stored);
                } else {
                    $values[$key] = is_scalar($stored) ? (string) $stored : '';
                }
            }
            $interfaces[$id] = [
                'options' => $values,
                'has_secret' => $secrets,
                'media' => trim(($config['media'] ?? '') . ' ' . ($config['mediaopt'] ?? '')),
                'media_choices' => $this->media_choices($id),
                'is_vlan' => interface_is_vlan($config['if'] ?? '') != null,
            ];
        }
        return ['interfaces' => (object) $interfaces, 'saved_id' => $this->saved_id];
    }

    /** What the card reports, written like the stock page's list: "1000baseT full-duplex". */
    private function media_choices(string $id): array {
        $device = get_real_interface($id);
        if (empty($device)) {
            return [];
        }
        $lines = [];
        exec('/sbin/ifconfig -m ' . escapeshellarg($device) . ' | /usr/bin/grep "media "', $lines);
        $choices = [];
        foreach ($lines as $line) {
            if (!preg_match('/media (.*)/', $line, $media)) {
                continue;
            }
            $choices[] = preg_match('/(.*) mediaopt (.*)/', $media[1], $parts) ? "{$parts[1]} {$parts[2]}" : $media[1];
        }
        return array_values(array_unique($choices));
    }

    private function clean(array $input, string $key, string $kind): string|bool {
        if ($kind === 'flag' || $kind === 'yes') {
            return !empty($input[$key]);
        }
        $value = $this->text($input, $key, 1024);
        if ($value === '') {
            return '';
        }
        $valid = match ($kind) {
            'hostname' => (bool) is_domain($value),
            'ipv4' => is_ipaddrv4($value),
            'ipv4list' => !array_filter(array_map('trim', explode(',', $value)), fn($ip) => !is_ipaddrv4($ip)),
            'bits' => ctype_digit($value) && (int) $value <= 32,
            'priority' => ctype_digit($value) && (int) $value <= 7,
            'number' => ctype_digit($value),
            'pdlen' => $value === 'none' || (ctype_digit($value) && (int) $value <= 16),
            'hex' => ctype_xdigit($value) && strlen($value) <= 8,
            'duid' => (bool) preg_match('/^[0-9a-fA-F]{1,2}(:[0-9a-fA-F]{1,2})*$/', $value),
            'path' => $value[0] === '/' && is_file($value),
            default => true,
        };
        if (!$valid) {
            $this->reject("Invalid value for {$key}.");
        }
        return $value;
    }

    protected function save(array $input): void {
        $id = $this->text($input, 'id', 32);
        $base = $input['base'] ?? [];
        $options = $input['options'] ?? [];
        if (!is_array($base) || !is_array($options)) {
            $this->reject('base and options must be objects.');
        }

        $previous = [];
        if ($id !== '') {
            $previous = array_key_exists($id, $this->section('interfaces')) ? config_get_path("interfaces/{$id}") : null;
            if (!is_array($previous)) {
                $this->reject('Unknown interface.');
            }
            if (preg_match('/^(ppp|pppoe|pptp|l2tp)/', (string) ($previous['ipaddr'] ?? '')) || isset($previous['wireless'])) {
                $this->reject('PPP and wireless interfaces cannot be saved this way, their settings would be lost.');
            }
        }

        // Check everything before anything is written.
        $clean = [];
        foreach ($options as $key => $value) {
            if (!array_key_exists($key, self::OPTIONS)) {
                $this->reject('Unknown interface option.');
            }
            [, $kind] = self::OPTIONS[$key];
            if ($kind === 'secret' && (string) $value === '') {
                continue;
            }
            $clean[$key] = $this->clean($options, $key, $kind);
        }
        if (!empty($clean['dhcp6-ia-pd-send-hint']) && ($clean['dhcp6-ia-pd-len'] ?? $previous['dhcp6-ia-pd-len'] ?? 'none') === 'none') {
            $this->reject('A DHCPv6 prefix delegation size is needed to send it as a hint.');
        }

        $media = null;
        if (array_key_exists('media', $input)) {
            $media = $this->text($input, 'media', 128);
            if ($media !== '' && ($id === '' || !in_array($media, $this->media_choices($id), true))) {
                $this->reject('The interface does not support this speed and duplex.');
            }
        }

        if (array_key_exists('track6-prefix-id', $clean)) {
            $tracked = (string) ($base['track6_interface'] ?? $previous['track6-interface'] ?? '');
            foreach ($this->section('interfaces') as $other => $config) {
                if ($other !== $id && ($config['ipaddrv6'] ?? '') === 'track6' && ($config['track6-interface'] ?? '') === $tracked
                    && (int) ($config['track6-prefix-id'] ?? 0) === hexdec($clean['track6-prefix-id'] ?: '0')) {
                    $this->reject('Another interface already tracks that interface with this prefix ID.');
                }
            }
        }

        // The REST API's own model does the base settings, with all of its validation.
        if ($id === '') {
            $model = new NetworkInterface(data: $base);
            $model->create();
            $id = (string) $model->id;
        } else {
            $model = new NetworkInterface(id: $id, data: $base);
            $model->update();
        }

        $config = config_get_path("interfaces/{$id}");
        $types = [
            'dhcp' => ($config['ipaddr'] ?? '') === 'dhcp',
            'dhcp6' => ($config['ipaddrv6'] ?? '') === 'dhcp6',
            'staticv6' => is_ipaddrv6($config['ipaddrv6'] ?? ''),
            'slaac' => ($config['ipaddrv6'] ?? '') === 'slaac',
            'track6' => ($config['ipaddrv6'] ?? '') === 'track6',
        ];
        foreach (self::OPTIONS as $key => [$type, $kind]) {
            if (!$types[$type]) {
                continue;
            }
            if (array_key_exists($key, $clean)) {
                $value = $clean[$key];
                if ($kind === 'hex') {
                    $value = hexdec($value === '' ? '0' : $value);
                } elseif ($kind === 'flag') {
                    $value = $value ? true : null;
                } elseif ($kind === 'yes') {
                    $value = $value ? 'yes' : null;
                }
            } else {
                // Put back exactly what was stored: pfSense keeps a switch that is on as an empty value.
                if (array_key_exists($key, $previous)) {
                    $config[$key] = $previous[$key];
                } else {
                    unset($config[$key]);
                }
                continue;
            }
            if ($value === null || $value === '') {
                unset($config[$key]);
            } else {
                $config[$key] = $value;
            }
        }
        // The REST API keeps the prefix ID under a key pfSense does not read.
        unset($config['track6-prefix-id--hex']);
        if ($media !== null) {
            [$type, $option] = array_pad(explode(' ', $media, 2), 2, '');
            foreach (['media' => $type, 'mediaopt' => $option] as $key => $value) {
                if ($value === '') {
                    unset($config[$key]);
                } else {
                    $config[$key] = $value;
                }
            }
        }
        config_set_path("interfaces/{$id}", $config);
        pfoui_write_config("Interface {$id} saved through pfsense-open-ui");
        $this->saved_id = $id;
    }
}
