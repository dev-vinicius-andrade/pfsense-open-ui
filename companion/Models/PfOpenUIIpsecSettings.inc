<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: VPN > IPsec > Advanced Settings. */
class PfOpenUIIpsecSettings extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const LOG_CATEGORIES = [
        'dmn', 'mgr', 'ike', 'chd', 'job', 'cfg', 'knl', 'net', 'asn', 'enc', 'imc', 'imv', 'pts', 'tls', 'esp', 'lib',
    ];
    /* Changing one of these needs a restart of the daemon. */
    private const RESTART_FLAGS = [
        'compression', 'pkcs11support', 'enableinterfacesuse', 'unityplugin', 'acceptunencryptedmainmode',
    ];
    private const FLAGS = ['strictcrlpolicy', 'makebeforebreak', 'ipsecbypass'];
    private const RETRANSMIT = [
        'ikev2_retransmit_tries', 'ikev2_retransmit_timeout', 'ikev2_retransmit_base', 'ikev2_retransmit_jitter',
        'ikev2_retransmit_limit',
    ];

    protected function state(): array {
        $ipsec = $this->section('ipsec');
        $state = [];
        foreach (array_merge(self::RESTART_FLAGS, self::FLAGS) as $key) {
            $state[$key] = isset($ipsec[$key]);
        }
        foreach (self::RETRANSMIT as $key) {
            $state[$key] = (string) ($ipsec[$key] ?? '');
        }
        foreach (['maxexchange', 'uniqueids', 'filtermode', 'dns-interval', 'port', 'port_nat_t'] as $key) {
            $state[$key] = (string) ($ipsec[$key] ?? '');
        }
        $state['autoexcludelanaddress'] = !isset($ipsec['noshuntlaninterfaces']);
        $state['async_crypto'] = ($ipsec['async_crypto'] ?? '') === 'enabled';
        foreach (self::LOG_CATEGORIES as $category) {
            $default = in_array($category, ['ike', 'chd', 'cfg']) ? '2' : '1';
            $level = (string) ($ipsec['logging'][$category] ?? '');
            $state['logging_' . $category] = $level === '' ? $default : $level;
        }
        $rules = [];
        foreach ((array) ($ipsec['bypassrules']['rule'] ?? []) as $rule) {
            $rules[] = "{$rule['source']}/{$rule['srcmask']} {$rule['destination']}/{$rule['dstmask']}";
        }
        $state['bypass_rules'] = implode("\n", $rules);
        return $state;
    }

    protected function save(array $input): void {
        require_once 'filter.inc';
        require_once 'shaper.inc';
        require_once 'ipsec.inc';
        require_once 'vpn.inc';
        require_once 'system.inc';
        $flag = fn(string $key) => ($input[$key] ?? false) === true;

        $levels = [];
        foreach (self::LOG_CATEGORIES as $category) {
            $levels[$category] = $this->choice($input, 'logging_' . $category, ['-1', '0', '1', '2', '3', '4']);
        }
        $maxexchange = $this->number($input, 'maxexchange', 3, 64);
        $interval = $this->number($input, 'dns-interval', 1, 2147483647);
        $uniqueids = $this->choice($input, 'uniqueids', ['', 'replace', 'no', 'never', 'keep']);
        $filtermode = $this->choice($input, 'filtermode', ['', 'enc', 'if_ipsec']);
        $port = $this->number($input, 'port', 1, 65535);
        $natport = $this->number($input, 'port_nat_t', 1, 65535);
        if ($port !== '' && $port === $natport) {
            $this->reject('IKE and NAT-T port numbers must be different.');
        }
        $retransmit = [];
        foreach (self::RETRANSMIT as $key) {
            $value = $this->text($input, $key, 20);
            if ($value !== '' && !is_numeric($value)) {
                $this->reject("{$key} must be a number.");
            }
            $retransmit[$key] = $value;
        }
        $rules = [];
        foreach (preg_split('/\n/', (string) ($input['bypass_rules'] ?? '')) as $line) {
            if (trim($line) === '') {
                continue;
            }
            $parts = preg_split('/\s+/', trim($line));
            $family = fn($net) => is_subnetv4($net) ? 4 : (is_subnetv6($net) ? 6 : 0);
            if (count($parts) !== 2 || !$family($parts[0]) || $family($parts[0]) !== $family($parts[1])) {
                $this->reject("Bypass rule '" . substr($line, 0, 100) . "' must be two subnets of one address family.");
            }
            [$source, $srcmask] = explode('/', $parts[0]);
            [$destination, $dstmask] = explode('/', $parts[1]);
            $rules[] = compact('source', 'srcmask', 'destination', 'dstmask');
        }
        if (count($rules) > 99) {
            $this->reject('At most 99 bypass rules.');
        }
        if (!$flag('pkcs11support') && config_path_enabled('ipsec', 'pkcs11support')) {
            foreach ($this->section('ipsec/phase1') as $phase1) {
                if (($phase1['authentication_method'] ?? '') === 'pkcs11' && !isset($phase1['disabled'])) {
                    $this->reject('PKCS#11 support is in use by a phase 1.');
                }
            }
        }

        $restart = false;
        foreach (self::RESTART_FLAGS as $key) {
            if ($flag($key) !== config_path_enabled('ipsec', $key)) {
                $restart = true;
                $this->set_or_delete("ipsec/{$key}", $flag($key));
            }
        }
        if ($maxexchange !== (string) config_get_path('ipsec/maxexchange', '')) {
            $restart = true;
            $this->set_or_delete('ipsec/maxexchange', $maxexchange);
        }
        $filterdns = $interval !== (string) config_get_path('ipsec/dns-interval', '');
        $this->set_or_delete('ipsec/dns-interval', $interval);
        foreach (self::FLAGS as $key) {
            $this->set_or_delete("ipsec/{$key}", $flag($key));
        }
        $this->set_or_delete('ipsec/noshuntlaninterfaces', !$flag('autoexcludelanaddress'));
        config_set_path('ipsec/async_crypto', $flag('async_crypto') ? 'enabled' : 'disabled');
        foreach ($levels as $category => $level) {
            config_set_path("ipsec/logging/{$category}", $level);
        }
        $this->set_or_delete('ipsec/uniqueids', $uniqueids);
        $this->set_or_delete('ipsec/filtermode', $filtermode);
        foreach ($retransmit as $key => $value) {
            $this->set_or_delete("ipsec/{$key}", $value);
        }
        config_set_path('ipsec/bypassrules', $rules ? ['rule' => $rules] : []);
        $this->set_or_delete('ipsec/port', $port);
        $this->set_or_delete('ipsec/port_nat_t', $natport);
        pfoui_write_config('Saved IPsec advanced settings.');
        filter_configure();
        ipsec_configure($restart, $filterdns);
        system_setup_sysctl();
        clear_subsystem_dirty('sysctl');
    }
}
