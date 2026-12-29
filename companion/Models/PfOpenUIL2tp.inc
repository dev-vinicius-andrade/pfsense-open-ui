<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: VPN > L2TP, settings and users. Secrets and passwords are never answered. */
class PfOpenUIL2tp extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const TEXT = ['mode', 'interface', 'localip', 'remoteip', 'l2tp_subnet', 'n_l2tp_units', 'paporchap', 'dns1',
        'dns2', 'mtu'];

    protected function state(): array {
        $l2tp = $this->section('l2tp');
        $radius = is_array($l2tp['radius'] ?? null) ? $l2tp['radius'] : [];
        $settings = [];
        foreach (self::TEXT as $key) {
            $settings[$key] = (string) ($l2tp[$key] ?? '');
        }
        $settings['radiusenable'] = isset($radius['enable']);
        $settings['radacct_enable'] = isset($radius['accounting']);
        $settings['radiusissueips'] = isset($radius['radiusissueips']);
        $settings['radiusserver'] = (string) ($radius['server'] ?? '');
        $users = [];
        foreach ($this->section('l2tp/user') as $id => $user) {
            $users[] = ['id' => (int) $id, 'name' => $user['name'] ?? '', 'ip' => $user['ip'] ?? ''];
        }
        $interfaces = [];
        foreach (get_configured_interface_with_descr() as $name => $description) {
            $interfaces[] = ['value' => $name, 'label' => $description];
        }
        return [
            'settings' => $settings,
            'has_secret' => !empty($l2tp['secret']),
            'has_radiussecret' => !empty($radius['secret']),
            'users' => $users,
            'interfaces' => $interfaces,
        ];
    }

    private function secret(array $input, string $key): string {
        $value = (string) ($input[$key] ?? '');
        if (strlen($value) > 256 || preg_match('/["#\r\n\t\x00]/', $value)) {
            $this->reject("Invalid content in {$key}.");
        }
        return $value;
    }

    protected function save(array $input): void {
        require_once 'vpn.inc';
        $action = $input['action'] ?? '';
        if ($action === 'user_save' || $action === 'user_delete') {
            $this->save_user($input, $action === 'user_delete');
            return;
        }
        if ($action !== 'settings') {
            $this->reject('Unknown action.');
        }
        $mode = $this->choice($input, 'mode', ['off', 'server']);
        $l2tp = $this->section('l2tp');
        if ($mode === 'off') {
            $l2tp['mode'] = 'off';
        } else {
            $radius_on = ($input['radiusenable'] ?? false) === true;
            $radius_ips = ($input['radiusissueips'] ?? false) === true;
            $interfaces = array_keys(get_configured_interface_with_descr());
            $interface = $this->choice($input, 'interface', $interfaces);
            $local = $this->text($input, 'localip');
            if (!is_ipaddrv4($local) || is_ipaddr_configured($local)) {
                $this->reject('The server address must be an IPv4 address that the firewall does not use.');
            }
            $subnet = $this->number($input, 'l2tp_subnet', 0, 32);
            $units = $this->number($input, 'n_l2tp_units', 1, 255);
            if ($subnet === '' || $units === '') {
                $this->reject('The remote subnet size and the number of users are required.');
            }
            $remote = $this->text($input, 'remoteip');
            if (!($radius_on && $radius_ips) && !is_ipaddrv4($remote)) {
                $this->reject('A valid remote start address is required.');
            }
            if (is_ipaddrv4($remote)) {
                $remote = gen_subnet($remote, $subnet);
                if (is_inrange_v4($local, $remote, ip_after($remote, (int) $units - 1))) {
                    $this->reject('The server address lies in the remote subnet.');
                }
            }
            $server = $this->text($input, 'radiusserver');
            if ($server !== '' && !is_ipaddrv4($server)) {
                $this->reject('The RADIUS server address is not valid.');
            }
            $radius = is_array($l2tp['radius'] ?? null) ? $l2tp['radius'] : [];
            $radiussecret = $this->secret($input, 'radiussecret');
            if ($radiussecret !== '') {
                $radius['secret'] = $radiussecret;
            }
            if ($radius_on && ($server === '' || empty($radius['secret']))) {
                $this->reject('RADIUS needs a server address and a shared secret.');
            }
            $dns1 = $this->text($input, 'dns1');
            $dns2 = $this->text($input, 'dns2');
            if (($dns1 !== '' && !is_ipaddrv4($dns1)) || ($dns2 !== '' && (!is_ipaddrv4($dns2) || $dns1 === ''))) {
                $this->reject('The DNS servers must be IPv4 addresses, the primary one first.');
            }
            $values = [
                'mode' => 'server', 'interface' => $interface, 'localip' => $local, 'remoteip' => $remote,
                'l2tp_subnet' => $subnet, 'n_l2tp_units' => $units,
                'paporchap' => $this->choice($input, 'paporchap', ['chap', 'chap-msv2', 'pap']),
            ];
            $l2tp = array_merge($l2tp, $values);
            foreach (['dns1' => $dns1, 'dns2' => $dns2, 'mtu' => $this->number($input, 'mtu', 576, 9000)] as $key => $value) {
                if ($value === '') {
                    unset($l2tp[$key]);
                } else {
                    $l2tp[$key] = $value;
                }
            }
            $secret = $this->secret($input, 'secret');
            if ($secret !== '') {
                $l2tp['secret'] = $secret;
            } elseif (($input['clear_secret'] ?? false) === true) {
                $l2tp['secret'] = '';
            }
            $radius['server'] = $server;
            $flags = ['enable' => $radius_on, 'accounting' => ($input['radacct_enable'] ?? false) === true,
                'radiusissueips' => $radius_ips];
            foreach ($flags as $key => $on) {
                if ($on) {
                    $radius[$key] = true;
                } else {
                    unset($radius[$key]);
                }
            }
            $l2tp['radius'] = $radius;
        }
        config_set_path('l2tp', $l2tp);
        pfoui_write_config('L2TP VPN configuration changed.');
        vpn_l2tp_configure();
    }

    private function save_user(array $input, bool $delete): void {
        $users = array_values($this->section('l2tp/user'));
        $editing = isset($input['id']);
        $id = $editing ? (int) $input['id'] : -1;
        if ($editing && (!isset($users[$id]) || ($users[$id]['name'] ?? '') !== $this->text($input, 'previous_name'))) {
            $this->reject('The user list changed in the meantime. Reload it and try again.');
        }
        if ($delete) {
            if (!$editing) {
                $this->reject('Nothing to delete.');
            }
            array_splice($users, $id, 1);
        } else {
            $name = $this->text($input, 'name', 64);
            if ($name === '' || preg_match('/[^a-zA-Z0-9.@\-_]/', $name)) {
                $this->reject('The user name is empty or contains invalid characters.');
            }
            foreach ($users as $other => $user) {
                if ($other !== $id && ($user['name'] ?? '') === $name) {
                    $this->reject('Another user with the same name already exists.');
                }
            }
            $password = $this->secret($input, 'password');
            if (str_starts_with(trim($password), '!')) {
                $this->reject("The password cannot start with '!'.");
            }
            if ($password === '' && !$editing) {
                $this->reject('A password is required.');
            }
            $ip = $this->text($input, 'ip');
            if ($ip !== '' && !is_ipaddr($ip)) {
                $this->reject('The IP address is not valid.');
            }
            $entry = $editing ? $users[$id] : [];
            $entry['name'] = $name;
            $entry['ip'] = $ip;
            if ($password !== '') {
                $entry['password'] = $password;
            }
            if ($editing) {
                $users[$id] = $entry;
            } else {
                $users[] = $entry;
            }
        }
        config_set_path('l2tp/user', $users);
        if (!$delete) {
            l2tp_users_sort();
        }
        pfoui_write_config($delete ? 'Deleted a L2TP VPN user.' : 'Configured a L2TP VPN user.');
        vpn_l2tp_updatesecret();
    }
}
