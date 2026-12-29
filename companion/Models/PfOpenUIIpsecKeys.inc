<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: VPN > IPsec > Pre-Shared Keys. The keys themselves are never answered. */
class PfOpenUIIpsecKeys extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const IDENT_TYPES = ['none', 'email', 'fqdn', 'userfqdn', 'keyid', 'asn1dn'];

    protected function state(): array {
        $keys = [];
        foreach ($this->section('ipsec/mobilekey') as $id => $key) {
            $keys[] = [
                'id' => (int) $id,
                'ident' => $key['ident'] ?? '',
                'type' => $key['type'] ?? 'PSK',
                'ident_type' => $key['ident_type'] ?? 'none',
                'pool_address' => $key['pool_address'] ?? '',
                'pool_netbits' => $key['pool_netbits'] ?? '',
                'dns_address' => $key['dns_address'] ?? '',
            ];
        }
        return ['keys' => $keys];
    }

    protected function save(array $input): void {
        require_once 'ipsec.inc';
        $keys = array_values($this->section('ipsec/mobilekey'));
        $editing = isset($input['id']);
        $id = $editing ? (int) $input['id'] : -1;
        if ($editing && !isset($keys[$id])) {
            $this->reject('That pre-shared key does not exist any more.');
        }
        /* The list position can move, so an edit or delete also names the entry. */
        if ($editing && ($keys[$id]['ident'] ?? '') !== $this->text($input, 'previous_ident')) {
            $this->reject('The list changed in the meantime. Reload it and try again.');
        }

        if (($input['action'] ?? '') === 'delete') {
            if (!$editing) {
                $this->reject('Nothing to delete.');
            }
            array_splice($keys, $id, 1);
            $message = 'Deleted an IPsec pre-shared key';
        } else {
            $ident = $this->text($input, 'ident');
            if ($ident === '' || preg_match('/[^a-zA-Z0-9@.\-]/', $ident)) {
                $this->reject('The identifier is empty or contains invalid characters.');
            }
            foreach ($this->section('system/user') as $user) {
                if (($user['name'] ?? '') === $ident) {
                    $this->reject('A user with this name already exists. Add the key to the user instead.');
                }
            }
            foreach ($keys as $other => $key) {
                if ($other !== $id && ($key['ident'] ?? '') === $ident) {
                    $this->reject('Another entry with the same identifier already exists.');
                }
            }
            $psk = (string) ($input['psk'] ?? '');
            if (strlen($psk) > 1024 || preg_match('/[^\x20-\x7e]/', $psk)) {
                $this->reject('The pre-shared key contains invalid characters.');
            }
            if ($psk === '' && !$editing) {
                $this->reject('A pre-shared key is required.');
            }
            $address = $this->text($input, 'pool_address');
            if ($address !== '' && !is_ipaddr($address)) {
                $this->reject('The virtual address pool is not a valid IP address.');
            }
            $dns = $this->text($input, 'dns_address');
            if ($dns !== '' && !is_ipaddr($dns)) {
                $this->reject('The DNS server is not a valid IP address.');
            }
            $entry = $editing ? $keys[$id] : [];
            $entry['ident'] = $ident;
            $entry['type'] = $this->choice($input, 'type', ['PSK', 'EAP']);
            if ($psk !== '') {
                $entry['pre-shared-key'] = $psk;
            }
            $entry['ident_type'] = $this->choice($input, 'ident_type', self::IDENT_TYPES);
            $entry['pool_address'] = $address;
            $entry['pool_netbits'] = $this->number($input, 'pool_netbits', 0, 128);
            $entry['dns_address'] = $dns;
            if ($editing) {
                $keys[$id] = $entry;
            } else {
                $keys[] = $entry;
            }
            $message = $editing ? 'Edited an IPsec pre-shared key' : 'Added an IPsec pre-shared key';
        }

        config_set_path('ipsec/mobilekey', $keys);
        pfoui_write_config($message);
        mark_subsystem_dirty('ipsec');
    }
}
