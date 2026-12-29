<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/**
 * pfsense-open-ui: the phase 1 and phase 2 entries for IPsec mobile clients. The package's own models require a
 * remote gateway and a remote network, which a mobile tunnel has not. Follows vpn_ipsec_phase1.php and
 * vpn_ipsec_phase2.php.
 */
class PfOpenUIIpsecMobileTunnel extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    /** Phase 1 keys that are stored as they are shown. */
    private const P1_KEYS = [
        'ikeid', 'iketype', 'mode', 'protocol', 'interface', 'authentication_method', 'myid_type', 'myid_data',
        'peerid_type', 'peerid_data', 'certref', 'caref', 'lifetime', 'rekey_time', 'reauth_time', 'rand_time',
        'dpd_delay', 'dpd_maxfail', 'nat_traversal', 'closeaction', 'descr',
    ];

    private function mobile_phase1_index(): ?int {
        foreach ($this->section('ipsec/phase1') as $index => $phase1) {
            if (isset($phase1['mobile'])) {
                return (int) $index;
            }
        }
        return null;
    }

    private function interfaces(): array {
        require_once 'interfaces.inc';
        require_once 'gwlb.inc';
        $list = get_configured_interface_with_descr();
        foreach (get_configured_vip_list() as $vip => $address) {
            $list[$vip] = $address;
        }
        foreach (array_keys((array) return_gateway_groups_array()) as $group) {
            $list[$group] = "Gateway group {$group}";
        }
        return $list;
    }

    protected function state(): array {
        require_once 'ipsec.inc';
        $index = $this->mobile_phase1_index();
        $phase1 = null;
        $phase2s = [];
        $has_psk = false;
        if ($index !== null) {
            $stored = (array) config_get_path("ipsec/phase1/{$index}", []);
            $has_psk = ($stored['pre-shared-key'] ?? '') !== '';
            $phase1 = [
                'disabled' => isset($stored['disabled']),
                'mobike' => ($stored['mobike'] ?? '') === 'on',
                'splitconn' => isset($stored['splitconn']),
                'prfselect_enable' => isset($stored['prfselect_enable']),
            ];
            foreach (self::P1_KEYS as $key) {
                $phase1[$key] = (string) ($stored[$key] ?? '');
            }
            $phase1['proposals'] = array_map(fn($item) => [
                'encryption_algorithm' => (string) ($item['encryption-algorithm']['name'] ?? ''),
                'keylen' => (string) ($item['encryption-algorithm']['keylen'] ?? ''),
                'hash_algorithm' => (string) ($item['hash-algorithm'] ?? ''),
                'dhgroup' => (string) ($item['dhgroup'] ?? ''),
                'prf_algorithm' => (string) ($item['prf-algorithm'] ?? ''),
            ], array_values((array) ($stored['encryption']['item'] ?? [])));

            foreach ($this->section('ipsec/phase2') as $phase2) {
                if (($phase2['ikeid'] ?? null) != $stored['ikeid']) {
                    continue;
                }
                $local = (array) ($phase2['localid'] ?? []);
                $phase2s[] = [
                    'uniqid' => (string) ($phase2['uniqid'] ?? ''),
                    'descr' => (string) ($phase2['descr'] ?? ''),
                    'disabled' => isset($phase2['disabled']),
                    'mode' => (string) ($phase2['mode'] ?? 'tunnel'),
                    'localid_type' => (string) ($local['type'] ?? ''),
                    'localid_address' => (string) ($local['address'] ?? ''),
                    'localid_netbits' => (string) ($local['netbits'] ?? ''),
                    'protocol' => (string) ($phase2['protocol'] ?? 'esp'),
                    'ciphers' => array_map(fn($item) => [
                        'name' => (string) ($item['name'] ?? ''),
                        'keylen' => (string) ($item['keylen'] ?? ''),
                    ], array_values((array) ($phase2['encryption-algorithm-option'] ?? []))),
                    'hashes' => array_values((array) ($phase2['hash-algorithm-option'] ?? [])),
                    'pfsgroup' => (string) ($phase2['pfsgroup'] ?? '0'),
                    'lifetime' => (string) ($phase2['lifetime'] ?? ''),
                ];
            }
        }

        $certificates = [];
        foreach ($this->section('cert') as $cert) {
            $certificates[] = ['value' => (string) $cert['refid'], 'label' => (string) ($cert['descr'] ?? $cert['refid'])];
        }
        $authorities = [];
        foreach ($this->section('ca') as $ca) {
            $authorities[] = ['value' => (string) $ca['refid'], 'label' => (string) ($ca['descr'] ?? $ca['refid'])];
        }
        $interfaces = [];
        foreach ($this->interfaces() as $value => $label) {
            $interfaces[] = ['value' => (string) $value, 'label' => (string) $label];
        }
        return [
            'phase1' => $phase1,
            'has_psk' => $has_psk,
            'phase2s' => $phase2s,
            'interfaces' => $interfaces,
            'certificates' => $certificates,
            'authorities' => $authorities,
        ];
    }

    protected function save(array $input): void {
        require_once 'ipsec.inc';
        require_once 'auth.inc';
        require_once 'certs.inc';
        match ($this->choice($input, 'action', ['save_phase1', 'delete_phase1', 'save_phase2', 'delete_phase2'])) {
            'save_phase1' => $this->save_phase1($input),
            'delete_phase1' => $this->delete_phase1(),
            'save_phase2' => $this->save_phase2($input),
            'delete_phase2' => $this->delete_phase2($input),
        };
        mark_subsystem_dirty('ipsec');
    }

    /** The interface choices of the stock phase 2 page, besides an address or network. */
    private function local_types(): array {
        $interfaces = array_keys(get_configured_interface_with_descr());
        return array_merge(['address', 'network'], array_map('strval', $interfaces));
    }

    private function save_phase1(array $input): void {
        global $p1_authentication_methods, $p1_ealgos, $p1_halgos, $p1_dhgroups, $ipsec_closeactions,
            $my_identifier_list, $peer_identifier_list;

        $index = $this->mobile_phase1_index();
        $entry = $index === null ? [] : (array) config_get_path("ipsec/phase1/{$index}", []);

        $entry['iketype'] = $this->choice($input, 'iketype', ['ikev1', 'ikev2', 'auto']);
        if ($entry['iketype'] === 'ikev2') {
            unset($entry['mode']);
        } else {
            $entry['mode'] = $this->choice($input, 'mode', ['main', 'aggressive']);
        }
        $entry['protocol'] = $this->choice($input, 'protocol', ['inet', 'inet6', 'both']);
        $entry['interface'] = $this->choice($input, 'interface', array_map('strval', array_keys($this->interfaces())));

        $methods = array_values(array_diff(array_keys($p1_authentication_methods), ['pkcs11']));
        $method = $this->choice($input, 'authentication_method', $methods);
        $entry['authentication_method'] = $method;
        if (str_starts_with($method, 'eap-') && $entry['iketype'] !== 'ikev2') {
            $this->reject('EAP methods work with IKEv2 only.');
        }
        if ($method === 'eap-radius') {
            foreach (array_filter(explode(',', (string) config_get_path('ipsec/client/user_source', ''))) as $name) {
                if ((auth_get_authserver($name)['type'] ?? '') !== 'radius') {
                    $this->reject('EAP-RADIUS needs RADIUS servers as the user source under Mobile Clients.');
                }
            }
        }

        $entry['myid_type'] = $this->choice($input, 'myid_type', array_map('strval', array_keys($my_identifier_list)));
        $entry['myid_data'] = $entry['myid_type'] === 'myaddress' ? '' : $this->identifier($input, 'myid_data', $entry['myid_type']);
        $peers = array_values(array_diff(array_map('strval', array_keys($peer_identifier_list)), ['peeraddress', 'address']));
        $entry['peerid_type'] = $this->choice($input, 'peerid_type', $peers);
        // Plain pre-shared key clients are identified by the keys on the Pre-Shared Keys tab.
        $entry['peerid_data'] = $entry['peerid_type'] === 'any' || ($method === 'pre_shared_key' && $this->text($input, 'peerid_data') === '')
            ? '' : $this->identifier($input, 'peerid_data', $entry['peerid_type']);

        if (in_array($method, ['pre_shared_key', 'xauth_psk_server'], true)) {
            unset($entry['certref']);
        } else {
            $entry['certref'] = $this->text($input, 'certref');
            $cert = lookup_cert($entry['certref'])['item'] ?? null;
            if (!is_array($cert)) {
                $this->reject('Choose a server certificate.');
            }
            if (!cert_check_pkey_compatibility($cert['prv'], 'IPsec')) {
                $this->reject('The certificate uses a curve that IPsec cannot use.');
            }
            if ((cert_get_purpose($cert['crt'])['server'] ?? '') === 'No') {
                $this->reject('Mobile clients need a server certificate.');
            }
        }
        if (in_array($method, ['cert', 'eap-tls', 'xauth_cert_server'], true)) {
            $entry['caref'] = $this->text($input, 'caref');
            if (!is_array(lookup_ca($entry['caref'])['item'] ?? null)) {
                $this->reject('Choose the certificate authority of the clients.');
            }
        } else {
            unset($entry['caref']);
        }
        if ($method === 'xauth_psk_server') {
            // Blank keeps the stored key.
            $key = $this->text($input, 'pre_shared_key', 1024);
            if ($key !== '') {
                if (!preg_match('/^[[:ascii:]]*$/', $key)) {
                    $this->reject('The pre-shared key has invalid characters.');
                }
                $entry['pre-shared-key'] = $key;
            } elseif (($entry['pre-shared-key'] ?? '') === '') {
                $this->reject('Enter a pre-shared key.');
            }
        } else {
            unset($entry['pre-shared-key']);
        }

        $proposals = $input['proposals'] ?? null;
        if (!is_array($proposals) || !$proposals || count($proposals) > 20) {
            $this->reject('Give at least one encryption proposal.');
        }
        $items = [];
        foreach ($proposals as $proposal) {
            if (!is_array($proposal)) {
                $this->reject('Invalid proposal.');
            }
            $name = $this->choice($proposal, 'encryption_algorithm', array_keys($p1_ealgos));
            if (preg_match('/gcm/', $name) && $entry['iketype'] !== 'ikev2') {
                $this->reject('AES-GCM works with IKEv2 only.');
            }
            $algorithm = ['name' => $name];
            if (isset($p1_ealgos[$name]['keysel'])) {
                $algorithm['keylen'] = $this->keylen($proposal, $p1_ealgos[$name]['keysel']);
            }
            $items[] = [
                'encryption-algorithm' => $algorithm,
                'hash-algorithm' => $this->choice($proposal, 'hash_algorithm', array_keys($p1_halgos)),
                'prf-algorithm' => $this->choice($proposal, 'prf_algorithm', array_keys($p1_halgos)),
                'dhgroup' => $this->choice($proposal, 'dhgroup', array_map('strval', array_keys($p1_dhgroups))),
            ];
        }
        $entry['encryption'] = ['item' => $items];

        foreach (['lifetime', 'rekey_time', 'reauth_time', 'rand_time', 'dpd_delay', 'dpd_maxfail'] as $key) {
            $entry[$key] = $this->number($input, $key, 0, 100000000);
        }
        foreach (['rekey_time', 'reauth_time'] as $key) {
            if ($entry['lifetime'] !== '' && (int) $entry[$key] >= (int) $entry['lifetime'] && (int) $entry[$key] > 0) {
                $this->reject('The lifetime must be longer than the rekey and reauthentication times.');
            }
        }
        if ($entry['dpd_delay'] === '') {
            unset($entry['dpd_delay'], $entry['dpd_maxfail']);
        }
        $entry['nat_traversal'] = $this->choice($input, 'nat_traversal', ['on', 'force']);
        $entry['mobike'] = ($input['mobike'] ?? false) === true ? 'on' : 'off';
        $entry['startaction'] = '';
        $entry['closeaction'] = $this->choice($input, 'closeaction', array_map('strval', array_keys($ipsec_closeactions)));
        $entry['descr'] = $this->text($input, 'descr', 255);
        $entry['mobile'] = true;
        foreach (['disabled' => true, 'splitconn' => true, 'prfselect_enable' => 'yes'] as $key => $on) {
            if (($input[$key] ?? false) === true) {
                $entry[$key] = $on;
            } else {
                unset($entry[$key]);
            }
        }

        if ($index === null) {
            $entry['ikeid'] = ipsec_ikeid_next();
            config_set_path('ipsec/phase1/', $entry);
        } else {
            config_set_path("ipsec/phase1/{$index}", $entry);
        }
        pfoui_write_config('Saved the IPsec mobile phase 1.');
    }

    private function identifier(array $input, string $key, string $type): string {
        $value = $this->text($input, $key, 512);
        $valid = match ($type) {
            'address' => is_ipaddr($value),
            'fqdn', 'dyn_dns' => is_domain($value),
            'user_fqdn' => str_contains($value, '@') && is_domain(explode('@', $value, 2)[1]),
            default => true,
        };
        if ($value === '' || !$valid) {
            $this->reject("Enter a valid value for {$key}.");
        }
        return $value;
    }

    private function keylen(array $input, array $selection): string {
        $value = $this->number($input, 'keylen', $selection['lo'], $selection['hi']);
        if ($value === '' || ((int) $value - $selection['lo']) % $selection['step'] !== 0) {
            $this->reject('Invalid key length.');
        }
        return $value;
    }

    private function delete_phase1(): void {
        $index = $this->mobile_phase1_index();
        if ($index === null) {
            $this->reject('There is no phase 1 for mobile clients.');
        }
        $ikeid = config_get_path("ipsec/phase1/{$index}/ikeid");
        $phase2s = array_values(array_filter($this->section('ipsec/phase2'), fn($p) => ($p['ikeid'] ?? null) != $ikeid));
        config_set_path('ipsec/phase2', $phase2s);
        config_del_path("ipsec/phase1/{$index}");
        config_set_path('ipsec/phase1', array_values($this->section('ipsec/phase1')));
        pfoui_write_config('Deleted the IPsec mobile phase 1 and its phase 2 entries.');
    }

    private function phase2_index(string $uniqid, mixed $ikeid): int {
        foreach ($this->section('ipsec/phase2') as $index => $phase2) {
            if (($phase2['uniqid'] ?? '') === $uniqid && ($phase2['ikeid'] ?? null) == $ikeid) {
                return (int) $index;
            }
        }
        $this->reject('That mobile phase 2 does not exist.');
    }

    private function mobile_ikeid(): mixed {
        $index = $this->mobile_phase1_index();
        if ($index === null) {
            $this->reject('Create the mobile phase 1 first.');
        }
        return config_get_path("ipsec/phase1/{$index}/ikeid");
    }

    private function save_phase2(array $input): void {
        global $p2_ealgos, $p2_halgos, $p2_pfskeygroups;

        $ikeid = $this->mobile_ikeid();
        $uniqid = $this->text($input, 'uniqid', 64);
        $index = $uniqid === '' ? null : $this->phase2_index($uniqid, $ikeid);
        $entry = $index === null ? [] : (array) config_get_path("ipsec/phase2/{$index}", []);

        $entry['ikeid'] = $ikeid;
        $entry['uniqid'] = $index === null ? uniqid() : $uniqid;
        $entry['reqid'] = $entry['reqid'] ?? ipsec_new_reqid();
        $entry['mode'] = $this->choice($input, 'mode', ['tunnel', 'tunnel6', 'transport']);
        $entry['mobile'] = true;

        if ($entry['mode'] === 'transport') {
            unset($entry['localid'], $entry['natlocalid']);
        } else {
            $type = $this->choice($input, 'localid_type', $this->local_types());
            $local = ['type' => $type];
            if ($type === 'address' || $type === 'network') {
                $address = $this->text($input, 'localid_address', 64);
                $valid = $entry['mode'] === 'tunnel' ? is_ipaddrv4($address) : is_ipaddrv6($address);
                if (!$valid) {
                    $this->reject('The local address does not fit the mode.');
                }
                $local['address'] = $address;
                if ($type === 'network') {
                    $bits = $this->number($input, 'localid_netbits', 0, $entry['mode'] === 'tunnel' ? 32 : 128);
                    if ($bits === '') {
                        $this->reject('Give the prefix length of the local network.');
                    }
                    $local['netbits'] = $bits;
                }
            }
            foreach ($this->section('ipsec/phase2') as $at => $other) {
                if (isset($other['mobile']) && $at !== $index && ($other['localid'] ?? null) == $local) {
                    $this->reject('Another mobile phase 2 already has this local network.');
                }
            }
            $entry['localid'] = $local;
        }

        $entry['protocol'] = $this->choice($input, 'protocol', ['esp', 'ah']);
        $ciphers = [];
        foreach ((array) ($input['ciphers'] ?? []) as $cipher) {
            if (!is_array($cipher)) {
                $this->reject('Invalid encryption algorithm.');
            }
            $name = $this->choice($cipher, 'name', array_keys($p2_ealgos));
            $item = ['name' => $name];
            if (isset($p2_ealgos[$name]['keysel'])) {
                $item['keylen'] = $this->keylen($cipher, $p2_ealgos[$name]['keysel']);
            }
            $ciphers[] = $item;
        }
        if ($entry['protocol'] === 'esp' && !$ciphers) {
            $this->reject('Choose an encryption algorithm.');
        }
        $entry['encryption-algorithm-option'] = $ciphers;
        $hashes = array_values((array) ($input['hashes'] ?? []));
        if (!$hashes || array_diff($hashes, array_keys($p2_halgos))) {
            $this->reject('Choose the hash algorithms from the list.');
        }
        $entry['hash-algorithm-option'] = $hashes;
        $entry['pfsgroup'] = $this->choice($input, 'pfsgroup', array_map('strval', array_keys($p2_pfskeygroups)));
        $entry['lifetime'] = $this->number($input, 'lifetime', 60, 100000000);
        foreach (['rekey_time', 'rand_time'] as $key) {
            // Not shown by the form; dropped when the new lifetime would make them invalid.
            if ($entry['lifetime'] !== '' && (int) ($entry[$key] ?? 0) >= (int) $entry['lifetime']) {
                unset($entry[$key]);
            }
        }
        $entry['descr'] = $this->text($input, 'descr', 255);
        if (($input['disabled'] ?? false) === true) {
            $entry['disabled'] = true;
        } else {
            unset($entry['disabled']);
        }

        if ($index === null) {
            config_set_path('ipsec/phase2/', $entry);
        } else {
            config_set_path("ipsec/phase2/{$index}", $entry);
        }
        pfoui_write_config('Saved an IPsec mobile phase 2.');
    }

    private function delete_phase2(array $input): void {
        $index = $this->phase2_index($this->text($input, 'uniqid', 64), $this->mobile_ikeid());
        config_del_path("ipsec/phase2/{$index}");
        config_set_path('ipsec/phase2', array_values($this->section('ipsec/phase2')));
        pfoui_write_config('Deleted an IPsec mobile phase 2.');
    }
}
