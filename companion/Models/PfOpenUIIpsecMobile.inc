<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: VPN > IPsec > Mobile Clients. */
class PfOpenUIIpsecMobile extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const TEXT = [
        'user_source', 'auth_groups', 'pool_address', 'pool_netbits', 'pool_address_v6', 'pool_netbits_v6',
        'radius_retransmit_base', 'radius_retransmit_timeout', 'radius_retransmit_tries', 'radius_sockets',
        'dns_domain', 'dns_split', 'dns_server1', 'dns_server2', 'dns_server3', 'dns_server4', 'wins_server1',
        'wins_server2', 'pfs_group', 'login_banner',
    ];
    private const FLAGS = ['enable', 'net_list', 'save_passwd', 'radius_ip_priority_enable'];

    private function mobile_phase1(): ?array {
        foreach ($this->section('ipsec/phase1') as $phase1) {
            if (isset($phase1['mobile'])) {
                return $phase1;
            }
        }
        return null;
    }

    protected function state(): array {
        require_once 'auth.inc';
        $client = $this->section('ipsec/client');
        $settings = [];
        foreach (self::TEXT as $key) {
            $settings[$key] = (string) ($client[$key] ?? '');
        }
        foreach (self::FLAGS as $key) {
            $settings[$key] = isset($client[$key]);
        }
        $settings['radiusaccounting'] = ($client['radiusaccounting'] ?? '') === 'enabled';
        $settings['group_source'] = ($client['group_source'] ?? '') === 'enabled';

        $groups = [];
        foreach ($this->section('system/group') as $group) {
            $privileges = (array) ($group['priv'] ?? []);
            if (array_intersect($privileges, ['page-all', 'user-ipsec-xauth-dialin'])) {
                $groups[] = $group['name'];
            }
        }
        $phase1 = $this->mobile_phase1();
        return [
            'settings' => $settings,
            'groups' => $groups,
            'auth_servers' => array_values(array_map('strval', array_keys(auth_get_authserver_list()))),
            'has_phase1' => $phase1 !== null,
        ];
    }

    protected function save(array $input): void {
        require_once 'auth.inc';
        $values = [];
        foreach (self::TEXT as $key) {
            $values[$key] = $this->text($input, $key, $key === 'login_banner' ? 1024 : 512);
        }
        $flag = fn(string $key) => ($input[$key] ?? false) === true;

        $servers = array_map('strval', array_keys(auth_get_authserver_list()));
        $sources = array_values(array_filter(explode(',', $values['user_source'])));
        if (!$sources || array_diff($sources, $servers)) {
            $this->reject('Choose a user authentication source from the list.');
        }
        $phase1 = $this->mobile_phase1();
        $eap_radius = ($phase1['authentication_method'] ?? '') === 'eap-radius';
        if ($eap_radius) {
            foreach ($sources as $name) {
                if ((auth_get_authserver($name)['type'] ?? '') !== 'radius') {
                    $this->reject('EAP-RADIUS allows only RADIUS servers as the user source.');
                }
            }
        }
        if ($flag('radius_ip_priority_enable') && !$eap_radius) {
            $this->reject('RADIUS IP priority needs EAP-RADIUS on the mobile phase 1.');
        }
        if ($values['pool_address'] !== '' && !is_ipaddrv4($values['pool_address'])) {
            $this->reject('The virtual address pool is not a valid IPv4 address.');
        }
        if ($values['pool_address_v6'] !== '' && !is_ipaddrv6($values['pool_address_v6'])) {
            $this->reject('The virtual IPv6 address pool is not a valid IPv6 address.');
        }
        $values['pool_netbits'] = $this->number($input, 'pool_netbits', 0, 32);
        $values['pool_netbits_v6'] = $this->number($input, 'pool_netbits_v6', 0, 128);
        foreach (['radius_retransmit_base', 'radius_retransmit_timeout'] as $key) {
            if ($values[$key] !== '' && !is_numeric($values[$key])) {
                $this->reject("{$key} must be a number.");
            }
        }
        foreach (['radius_retransmit_tries', 'radius_sockets'] as $key) {
            $values[$key] = $this->number($input, $key, 0, 1000000);
        }
        if ($values['dns_domain'] !== '' && !is_domain($values['dns_domain'])) {
            $this->reject('The DNS default domain is not valid.');
        }
        $values['dns_split'] = preg_replace('/[\s,]+/', ' ', $values['dns_split']);
        foreach (array_filter(explode(' ', $values['dns_split'])) as $domain) {
            if (!is_domain($domain)) {
                $this->reject('The split DNS list is not a list of domains.');
            }
        }
        foreach (['dns_server1', 'dns_server2', 'dns_server3', 'dns_server4', 'wins_server1', 'wins_server2'] as $key) {
            if ($values[$key] !== '' && !is_ipaddr($values[$key])) {
                $this->reject("{$key} is not a valid IP address.");
            }
        }
        if (preg_match('/[{}#]/', $values['login_banner'])) {
            $this->reject('Invalid content in the login banner.');
        }
        if ($values['pfs_group'] !== '') {
            $values['pfs_group'] = $this->number($input, 'pfs_group', 0, 32);
        }

        if (!$flag('group_source')) {
            $values['auth_groups'] = '';
        }
        if ($values['pool_address'] === '') {
            $values['pool_netbits'] = '';
        }
        if ($values['pool_address_v6'] === '') {
            $values['pool_netbits_v6'] = '';
        }
        foreach ($values as $key => $value) {
            $this->set_or_delete("ipsec/client/{$key}", $value);
        }
        foreach (self::FLAGS as $key) {
            $this->set_or_delete("ipsec/client/{$key}", $flag($key));
        }
        config_set_path('ipsec/client/radiusaccounting', $flag('radiusaccounting') ? 'enabled' : 'disabled');
        config_set_path('ipsec/client/group_source', $flag('group_source') ? 'enabled' : 'disabled');
        pfoui_write_config('Saved IPsec Mobile Clients configuration.');
        mark_subsystem_dirty('ipsec');
    }
}
