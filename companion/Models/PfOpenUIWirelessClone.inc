<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

require_once __DIR__ . '/PfOpenUIIfTypesTrait.php';

/** pfsense-open-ui: Interfaces > Wireless (the cloned wireless interfaces). */
class PfOpenUIWirelessClone extends Model {
    use PfOpenUIIfTypesTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private function parents(): array {
        require_once 'interfaces.inc';
        $list = [];
        foreach (interface_list_wireless() as $card) {
            $list[$card['if']] = $card['descr'];
        }
        return $list;
    }

    private function state(): array {
        $parents = $this->parents();
        $items = [];
        foreach (config_get_path('wireless/clone', []) as $clone) {
            $items[] = [
                'key' => strval($clone['cloneif'] ?? ''),
                'if' => strval($clone['if'] ?? ''),
                'mode' => strval($clone['mode'] ?? 'bss'),
                'descr' => strval($clone['descr'] ?? ''),
                'assigned' => $this->assigned_to(strval($clone['cloneif'] ?? '')),
            ];
        }
        return ['items' => $items, 'parents' => self::options($parents)];
    }

    protected function save_item(string $key, array $item): void {
        require_once 'interfaces.inc';

        $index = $key === '' ? null : $this->index_of('wireless/clone', 'cloneif', $key);
        $old = $index === null ? [] : config_get_path("wireless/clone/{$index}", []);
        $parent = $this->text($item, 'if', 32);
        if (!array_key_exists($parent, $this->parents())) {
            $this->reject('Invalid parent interface.');
        }
        $clone = [
            'if' => $parent,
            'mode' => $this->choice($item, 'mode', ['bss', 'adhoc', 'hostap']),
            'descr' => $this->text($item, 'descr', 200),
        ];
        if ($old && $this->assigned_to($old['cloneif']) !== '') {
            if ($parent !== $old['if']) {
                $this->reject('This clone cannot move while it is assigned as an interface.');
            }
            if ($clone['mode'] !== $old['mode']) {
                $this->reject('It is assigned: change the mode in the wireless settings of that interface.');
            }
        }
        if ($old && $parent === $old['if']) {
            $clone['cloneif'] = $old['cloneif'];
        } else {
            $used = array_column(config_get_path('wireless/clone', []), 'cloneif');
            for ($n = 0; in_array("{$parent}_wlan{$n}", $used, true); $n++);
            $clone['cloneif'] = "{$parent}_wlan{$n}";
        }
        if (!interface_wireless_clone($clone['cloneif'], $clone)) {
            $this->reject('The card could not create the interface; it may not support another clone in this mode.');
        }
        if ($old && $old['cloneif'] !== $clone['cloneif'] && does_interface_exist($old['cloneif'])) {
            pfSense_interface_destroy($old['cloneif']);
        }
        $clones = config_get_path('wireless/clone', []);
        if ($index === null) {
            $clones[] = $clone;
        } else {
            $clones[$index] = $clone;
        }
        usort($clones, fn($a, $b) => strnatcmp($a['cloneif'], $b['cloneif']));
        config_set_path('wireless/clone', $clones);
        pfoui_checked_write(fn () => $this->write_config('Wireless interface saved'));
    }

    protected function delete_item(string $key): void {
        require_once 'interfaces.inc';

        $index = $this->index_of('wireless/clone', 'cloneif', $key);
        if ($this->assigned_to($key) !== '') {
            $this->reject('This clone cannot be deleted while it is assigned as an interface.');
        }
        if (does_interface_exist($key)) {
            pfSense_interface_destroy($key);
        }
        config_del_path("wireless/clone/{$index}");
        pfoui_checked_write(fn () => $this->write_config('Wireless interface deleted'));
    }
}
