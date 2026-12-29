<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

require_once __DIR__ . '/PfOpenUIIfTypesTrait.php';

/** pfsense-open-ui: Interfaces > GIFs. */
class PfOpenUIGIF extends Model {
    use PfOpenUIIfTypesTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    /** The configuration stores an alias address of the parent as `interface|address`. */
    private static function parent_of(array $gif): string {
        $parent = strval($gif['if'] ?? '');
        return empty($gif['ipaddr']) ? $parent : "{$parent}|{$gif['ipaddr']}";
    }

    private function state(): array {
        require_once 'interfaces.inc';
        $items = [];
        foreach (config_get_path('gifs/gif', []) as $gif) {
            $items[] = [
                'key' => strval($gif['gifif'] ?? ''),
                'if' => self::parent_of($gif),
                'remote_addr' => strval($gif['remote-addr'] ?? ''),
                'tunnel_local_addr' => strval($gif['tunnel-local-addr'] ?? ''),
                'tunnel_remote_addr' => strval($gif['tunnel-remote-addr'] ?? ''),
                'tunnel_remote_net' => strval($gif['tunnel-remote-net'] ?? ''),
                'link1' => isset($gif['link1']),
                'link2' => isset($gif['link2']),
                'descr' => strval($gif['descr'] ?? ''),
                'assigned' => $this->assigned_to(strval($gif['gifif'] ?? '')),
            ];
        }
        return ['items' => $items, 'parents' => self::options(get_possible_listen_ips())];
    }

    protected function save_item(string $key, array $item): void {
        require_once 'interfaces.inc';

        $index = $key === '' ? null : $this->index_of('gifs/gif', 'gifif', $key);
        $old = $index === null ? [] : config_get_path("gifs/gif/{$index}", []);
        $parent = $this->text($item, 'if', 128);
        if (!array_key_exists($parent, get_possible_listen_ips()) && (!$old || $parent !== self::parent_of($old))) {
            $this->reject('Invalid parent interface.');
        }
        $remote = $this->text($item, 'remote_addr', 64);
        $local = $this->text($item, 'tunnel_local_addr', 64);
        $peer = $this->text($item, 'tunnel_remote_addr', 64);
        foreach ([$remote, $local, $peer] as $address) {
            if (!is_ipaddr($address)) {
                $this->reject('The remote and tunnel addresses must be IP addresses without a prefix.');
            }
        }
        if (is_ipaddrv4($local) !== is_ipaddrv4($peer)) {
            $this->reject('The two tunnel addresses must be of the same family.');
        }
        $bits = $this->number($item, 'tunnel_remote_net', 1, is_ipaddrv4($local) ? 32 : 128);
        if ($bits === '') {
            $this->reject('The tunnel subnet is required.');
        }

        $gif = [];
        [$gif['if'], $address] = array_pad(explode('|', $parent, 2), 2, '');
        if ($address !== '') {
            if (is_ipaddr($address) && is_ipaddrv4($address) !== is_ipaddrv4($remote)) {
                $this->reject('The alias address family has to match the remote address.');
            }
            $gif['ipaddr'] = $address;
        }
        foreach (config_get_path('gifs/gif', []) as $i => $other) {
            if ($i !== $index && $other['if'] === $gif['if'] && $other['tunnel-remote-addr'] === $peer) {
                $this->reject("A GIF to {$peer} is already defined.");
            }
        }
        $gif['tunnel-local-addr'] = $local;
        $gif['tunnel-remote-addr'] = $peer;
        $gif['tunnel-remote-net'] = $bits;
        $gif['remote-addr'] = $remote;
        $gif['descr'] = $this->text($item, 'descr', 200);
        foreach (['link1', 'link2'] as $flag) {
            if (($item[$flag] ?? false) === true) {
                $gif[$flag] = '';
            }
        }
        $gif['gifif'] = strval($old['gifif'] ?? '');
        $gif['gifif'] = interface_gif_configure($gif);
        if (!preg_match('/^gif[0-9]+$/D', strval($gif['gifif']))) {
            $this->reject('The interface could not be created.');
        }
        if ($index === null) {
            config_set_path('gifs/gif/', $gif);
        } else {
            config_set_path("gifs/gif/{$index}", $gif);
        }
        pfoui_checked_write(fn () => $this->write_config('GIF interface saved'));

        $assigned = $this->assigned_to($gif['gifif']);
        if ($assigned !== '') {
            interface_configure($assigned);
        }
    }

    protected function delete_item(string $key): void {
        require_once 'interfaces.inc';

        $index = $this->index_of('gifs/gif', 'gifif', $key);
        if ($this->assigned_to($key) !== '') {
            $this->reject('This GIF tunnel cannot be deleted while it is assigned as an interface.');
        }
        if (does_interface_exist($key)) {
            pfSense_interface_destroy($key);
        }
        config_del_path("gifs/gif/{$index}");
        pfoui_checked_write(fn () => $this->write_config('GIF interface deleted'));
    }
}
