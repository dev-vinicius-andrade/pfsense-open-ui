<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the default gateways of System > Routing. The REST API only accepts gateways that are in the
 * configuration; DHCP and PPPoE gateways are not.
 */
class PfOpenUIDefaultGateway extends Model {
    public StringField $defaultgw4;
    public StringField $defaultgw6;
    public StringField $dynamic;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->defaultgw4 = new StringField(default: '', allow_empty: true, maximum_length: 64);
        $this->defaultgw6 = new StringField(default: '', allow_empty: true, maximum_length: 64);
        $this->dynamic = new StringField(
            default: [],
            many: true,
            delimiter: ',',
            allow_empty: true,
            read_only: true,
            help_text: 'Gateways that are not in the configuration, as `name|inet` or `name|inet6`.',
        );

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private function configured(): array {
        return array_column(config_get_path('gateways/gateway_item', []), 'name');
    }

    private function dynamic_gateways(): array {
        require_once 'gwlb.inc';
        $configured = $this->configured();
        $found = [];
        foreach (return_gateways_array() as $name => $gateway) {
            if (!in_array($name, $configured, true)) {
                $found[$name] = $gateway['ipprotocol'];
            }
        }
        return $found;
    }

    public function get_internal(): array {
        $dynamic = [];
        foreach ($this->dynamic_gateways() as $name => $family) {
            $dynamic[] = "{$name}|{$family}";
        }
        return [
            'defaultgw4' => config_get_path('gateways/defaultgw4', ''),
            'defaultgw6' => config_get_path('gateways/defaultgw6', ''),
            'dynamic' => implode(',', $dynamic),
        ];
    }

    public function _create(): void {
        $known = $this->dynamic_gateways();
        foreach (config_get_path('gateways/gateway_item', []) as $gateway) {
            $known[$gateway['name']] = $gateway['ipprotocol'];
        }
        foreach (config_get_path('gateways/gateway_group', []) as $group) {
            # A group has the address family of its members.
            foreach (($group['item'] ?? []) as $item) {
                $member = explode('|', $item)[0];
                if (isset($known[$member])) {
                    $known[$group['name']] = $known[$member];
                    break;
                }
            }
        }

        $chosen = ['defaultgw4' => [$this->defaultgw4->value, 'inet'], 'defaultgw6' => [$this->defaultgw6->value, 'inet6']];
        foreach ($chosen as $field => [$value, $family]) {
            # Empty is automatic, `-` is none. What is stored already is accepted as it is.
            $unchanged = $value === config_get_path("gateways/{$field}", '');
            if (!$unchanged and $value !== '' and $value !== '-' and ($known[$value] ?? null) !== $family) {
                throw new ValidationError(
                    message: "Field `{$field}` is not a gateway or gateway group of that address family.",
                    response_id: 'PFOPENUI_DEFAULT_GATEWAY_UNKNOWN',
                );
            }
        }
        foreach ($chosen as $field => [$value]) {
            config_set_path("gateways/{$field}", $value);
        }

        mark_subsystem_dirty('staticroutes');
        pfoui_write_config('Default gateway changed');
    }
}
