<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: saves a gateway group the way System > Routing > Gateway Groups does. The REST API package adds
 * the `_vip` prefix of a virtual IP twice, so groups that use one are saved through here.
 */
class PfOpenUIGatewayGroup extends Model {
    public StringField $name;
    public StringField $trigger;
    public StringField $descr;
    public StringField $members;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->name = new StringField(required: true, maximum_length: 31);
        $this->trigger = new StringField(required: true, choices: ['down', 'downloss', 'downlatency', 'downlosslatency']);
        $this->descr = new StringField(default: '', allow_empty: true, maximum_length: 200);
        $this->members = new StringField(
            required: true,
            many: true,
            help_text: 'One `gateway|tier|virtual IP` per member; the virtual IP is `address` or its unique id.',
        );

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    private function refuse(string $message): never {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_GATEWAY_GROUP_INVALID');
    }

    public function _create(): void {
        require_once 'gwlb.inc';
        require_once 'util.inc';

        $name = $this->name->value;
        if (!is_validaliasname($name)) {
            $this->refuse('The name of the group is not valid.');
        }

        $gateways = [];
        foreach (config_get_path('gateways/gateway_item', []) as $gateway) {
            $gateways[$gateway['name']] = $gateway;
        }
        if (isset($gateways[$name])) {
            $this->refuse('A gateway has that name.');
        }

        $index = null;
        $stored = [];
        foreach (config_get_path('gateways/gateway_group', []) as $i => $group) {
            if ($group['name'] === $name) {
                $index = $i;
                $stored = $group;
            }
        }
        $known = [];
        foreach (($stored['item'] ?? []) as $item) {
            $known[explode('|', $item)[0]] = true;
        }

        $items = [];
        $family = null;
        foreach ($this->members->value as $member) {
            $parts = explode('|', $member);
            if (count($parts) !== 3) {
                $this->refuse('A member is `gateway|tier|virtual IP`.');
            }
            [$gwname, $tier, $vip] = $parts;
            # A member that was deleted or is dynamic stays as long as it was one already.
            if (!isset($gateways[$gwname]) and !isset($known[$gwname])) {
                $this->refuse('A member is not a gateway.');
            }
            if (!preg_match('/^[1-5]$/', $tier)) {
                $this->refuse('A tier is a number from 1 to 5.');
            }
            $gateway = $gateways[$gwname] ?? null;
            if ($gateway) {
                $family ??= $gateway['ipprotocol'];
                if ($family !== $gateway['ipprotocol']) {
                    $this->refuse('The gateways of a group use one address family.');
                }
            }
            if ($vip !== 'address') {
                $vip = "_vip{$vip}";
                $allowed = $gateway ? build_vip_list($gateway['interface'], $gateway['ipprotocol']) : [];
                if (!isset($allowed[$vip])) {
                    $this->refuse("That virtual IP is not one of the interface of {$gwname}.");
                }
            }
            $items[] = "{$gwname}|{$tier}|{$vip}";
        }

        $group = $stored;
        $group['name'] = $name;
        $group['item'] = $items;
        $group['trigger'] = $this->trigger->value;
        $group['descr'] = $this->descr->value;
        if ($index === null) {
            config_set_path('gateways/gateway_group/', $group);
        } else {
            config_set_path("gateways/gateway_group/{$index}", $group);
        }

        mark_subsystem_dirty('staticroutes');
        mark_subsystem_dirty('gwgroup.' . $name);
        pfoui_write_config('Gateway Groups settings saved');
    }
}
