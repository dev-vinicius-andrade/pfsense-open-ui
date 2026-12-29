<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

require_once __DIR__ . '/PfOpenUIIfTypesTrait.php';

/** pfsense-open-ui: Interfaces > QinQs. */
class PfOpenUIQinQ extends Model {
    use PfOpenUIIfTypesTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    /** The interfaces a QinQ can sit on, as the pfSense page lists them. */
    private function parents(): array {
        require_once 'interfaces.inc';
        $ports = get_interface_list();
        $laggs = get_lagg_interface_list();
        $ports = array_merge($ports, $laggs);
        foreach ($laggs as $lagg) {
            foreach (explode(',', $lagg['members']) as $member) {
                unset($ports[$member]);
            }
        }
        # OpenVPN tun devices cannot carry VLANs.
        foreach (array_keys($ports) as $name) {
            if (!preg_match('/ovpn([cs])([1-9]+)/', $name, $m)) {
                continue;
            }
            $kind = $m[1] === 'c' ? 'client' : 'server';
            foreach (config_get_path("openvpn/openvpn-{$kind}", []) as $vpn) {
                if ($vpn['vpnid'] == $m[2] && $vpn['dev_mode'] === 'tun') {
                    unset($ports[$name]);
                }
            }
        }
        $list = [];
        foreach ($ports as $name => $info) {
            $list[$name] = empty($info['mac']) ? $name : "{$name} ({$info['mac']})";
        }
        return $list;
    }

    private function state(): array {
        require_once 'interfaces.inc';
        $items = [];
        foreach (config_get_path('qinqs/qinqentry', []) as $qinq) {
            $members = array_values(array_filter(explode(' ', strval($qinq['members'] ?? '')), 'strlen'));
            $used = array_values(array_filter($members, fn($tag) => qinq_inuse($qinq, $tag)));
            $items[] = [
                'key' => strval($qinq['vlanif'] ?? ''),
                'if' => strval($qinq['if'] ?? ''),
                'tag_type' => strval($qinq['tag_type'] ?? '') ?: 'stag',
                'tag' => strval($qinq['tag'] ?? ''),
                'members' => implode(' ', $members),
                'descr' => strval($qinq['descr'] ?? ''),
                'autogroup' => isset($qinq['autogroup']),
                'in_use' => vlan_inuse($qinq) || count($used) > 0,
            ];
        }
        return ['items' => $items, 'parents' => self::options($this->parents())];
    }

    /** `10 20-30` to a list of unique tags. */
    private function members(string $text): array {
        $tags = [];
        foreach (preg_split('/[\s,]+/', $text, -1, PREG_SPLIT_NO_EMPTY) as $part) {
            if (!preg_match('/^(\d{1,4})(?:[-:](\d{1,4}))?$/D', $part, $m)) {
                $this->reject('Member tags are numbers or ranges such as 10-20.');
            }
            $from = (int) $m[1];
            $to = (int) ($m[2] ?? $m[1]);
            if ($from < 1 || $to > 4094 || $from > $to) {
                $this->reject('Member tags are from 1 to 4094.');
            }
            for ($tag = $from; $tag <= $to; $tag++) {
                $tags[$tag] = $tag;
            }
        }
        if (!$tags) {
            $this->reject('At least one member tag is needed.');
        }
        return array_values($tags);
    }

    protected function save_item(string $key, array $item): void {
        require_once 'interfaces.inc';

        $index = $key === '' ? null : $this->index_of('qinqs/qinqentry', 'vlanif', $key);
        $old = $index === null ? [] : config_get_path("qinqs/qinqentry/{$index}", []);
        $parent = $this->text($item, 'if', 32);
        $tag = $this->number($item, 'tag', 1, 4094);
        if (!array_key_exists($parent, $this->parents())) {
            $this->reject('Invalid parent interface.');
        }
        if ($tag === '') {
            $this->reject('The first level tag is required.');
        }
        if ($old && ($old['tag'] != $tag || $old['if'] !== $parent)) {
            $this->reject('The interface and first level tag of an existing entry cannot change.');
        }
        if (!$old) {
            foreach (config_get_path('qinqs/qinqentry', []) as $other) {
                if ($other['tag'] == $tag && $other['if'] === $parent) {
                    $this->reject('A QinQ with this tag exists on that interface; edit it.');
                }
            }
            foreach (config_get_path('vlans/vlan', []) as $vlan) {
                if ($vlan['tag'] == $tag && $vlan['if'] === $parent) {
                    $this->reject('A VLAN uses this tag on that interface; remove it first.');
                }
            }
        }
        $members = $this->members($this->text($item, 'members', 8192));
        foreach ($members as $member) {
            if (strlen("{$parent}.{$tag}.{$member}") > IF_NAMESIZE) {
                $this->reject("The interface name {$parent}.{$tag}.{$member} is too long.");
            }
        }
        $removed = $old ? array_diff(explode(' ', $old['members']), $members) : [];
        foreach ($removed as $member) {
            if (qinq_inuse($old, $member)) {
                $this->reject("Tag {$member} cannot be removed while it is assigned as an interface.");
            }
        }

        $qinq = [
            'if' => $parent,
            'tag_type' => $this->choice($item, 'tag_type', ['ctag', 'stag']),
            'tag' => $tag,
            'members' => implode(' ', $members),
            'descr' => $this->text($item, 'descr', 200),
        ];
        $autogroup = ($item['autogroup'] ?? false) === true;
        if ($autogroup) {
            $qinq['autogroup'] = true;
        }
        $qinq['vlanif'] = vlan_interface($qinq);

        if ($old) {
            foreach ($removed as $member) {
                if (ctype_digit(strval($member))) {
                    mwexec('/sbin/ifconfig ' . escapeshellarg("{$qinq['vlanif']}.{$member}") . ' destroy');
                }
            }
            foreach (array_diff($members, explode(' ', $old['members'])) as $member) {
                $inner = ['if' => $qinq['vlanif'], 'tag' => $member];
                interface_qinq2_configure($inner);
            }
            config_set_path("qinqs/qinqentry/{$index}", $qinq);
            interface_vlan_set_tag_type($qinq['vlanif'], $qinq['tag_type']);
        } else {
            if (!interface_qinq_configure($qinq)) {
                $this->reject('The QinQ interface could not be created.');
            }
            config_set_path('qinqs/qinqentry/', $qinq);
        }
        if ($autogroup) {
            $this->group($qinq, $members);
        }
        pfoui_checked_write(fn () => $this->write_config('QinQ interface saved'));
    }

    /** Adds the interfaces of the entry to the interface group "QinQ". */
    private function group(array $qinq, array $members): void {
        $names = array_map(fn($member) => qinq_interface($qinq, $member), $members);
        $names[] = $qinq['vlanif'];
        foreach (config_get_path('ifgroups/ifgroupentry', []) as $index => $group) {
            if ($group['ifname'] === 'QinQ') {
                $all = array_unique(array_merge(preg_split('/ /', $group['members'], -1, PREG_SPLIT_NO_EMPTY), $names));
                config_set_path("ifgroups/ifgroupentry/{$index}/members", implode(' ', $all));
                return;
            }
        }
        config_set_path('ifgroups/ifgroupentry/', [
            'ifname' => 'QinQ', 'members' => implode(' ', $names), 'descr' => 'QinQ VLANs group',
        ]);
    }

    protected function delete_item(string $key): void {
        require_once 'interfaces.inc';

        $index = $this->index_of('qinqs/qinqentry', 'vlanif', $key);
        $qinq = config_get_path("qinqs/qinqentry/{$index}", []);
        if (vlan_inuse($qinq)) {
            $this->reject('This QinQ cannot be deleted while it is assigned as an interface.');
        }
        $members = preg_split('/ /', strval($qinq['members']), -1, PREG_SPLIT_NO_EMPTY);
        foreach ($members as $member) {
            if (qinq_inuse($qinq, $member)) {
                $this->reject("This QinQ cannot be deleted while tag {$member} is assigned as an interface.");
            }
        }
        foreach ($members as $member) {
            mwexec('/sbin/ifconfig ' . escapeshellarg("{$qinq['vlanif']}.{$member}") . ' destroy');
        }
        if (does_interface_exist($qinq['vlanif'])) {
            pfSense_interface_destroy($qinq['vlanif']);
        }
        config_del_path("qinqs/qinqentry/{$index}");
        pfoui_checked_write(fn () => $this->write_config('QinQ interface deleted'));
    }
}
