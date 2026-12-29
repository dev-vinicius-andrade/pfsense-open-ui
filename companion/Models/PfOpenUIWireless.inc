<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

require_once __DIR__ . '/PfOpenUIIfTypesTrait.php';

/**
 * pfsense-open-ui: the wireless part of the stock Interfaces > (interface) page, for assigned wireless interfaces.
 * Saving leaves the change pending, as that page does; POST /interface/apply activates it. Keys and passwords are
 * never returned; an empty one keeps what is stored.
 */
class PfOpenUIWireless extends Model {
    use PfOpenUIIfTypesTrait;

    private const TEXTS = [
        'standard', 'mode', 'protmode', 'ssid', 'channel', 'channel_width', 'authmode', 'distance', 'regdomain',
        'regcountry', 'reglocation', 'diversity', 'txantenna', 'rxantenna',
    ];

    private const WPA_TEXTS = [
        'wpa_mode', 'wpa_key_mgmt', 'wpa_pairwise', 'wpa_group_rekey', 'wpa_gmk_rekey', 'wpa_eap_client_mode',
        'wpa_eap_inner_auth', 'wpa_eap_inner_id', 'wpa_eap_cert', 'wpa_eap_ca',
    ];

    /** Read by interfaces.inc from the wireless node itself. */
    private const RADIUS = ['auth_server_addr', 'auth_server_port', 'auth_server_addr2', 'auth_server_port2'];

    private const SECRETS = [
        'passphrase' => 'wpa/passphrase', 'inner_password' => 'wpa/wpa_eap_inner_password',
        'auth_secret' => 'auth_server_shared_secret', 'auth_secret2' => 'auth_server_shared_secret2',
    ];

    private const FLAGS = [
        'hidessid' => 'hidessid/enable', 'apbridge' => 'apbridge/enable', 'wme' => 'wme/enable',
        'wpa_enable' => 'wpa/enable', 'ieee8021x' => 'wpa/ieee8021x/enable',
    ];

    private const WPA_SWITCHES = ['rsn_preauth' => 'wpa/rsn_preauth', 'wpa_strict_rekey' => 'wpa/wpa_strict_rekey'];

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private static function node(array $tree, string $path): mixed {
        foreach (explode('/', $path) as $part) {
            if (!is_array($tree) || !array_key_exists($part, $tree)) {
                return null;
            }
            $tree = $tree[$part];
        }
        return $tree;
    }

    private static function card(string $if): array {
        $modes = get_wireless_modes($if);
        $names = ['11g' => '11b/g', '11ng' => '11b/g/n', '11na' => '11a/n'];
        $channels = [];
        foreach (is_array($modes) ? $modes : [] as $standard => $list) {
            foreach ($list as $channel) {
                $channels[$channel] = ($names[$standard] ?? $standard) . " - {$channel}";
            }
        }
        ksort($channels, SORT_NUMERIC);
        return [
            'standards' => array_map('strval', array_keys(is_array($modes) ? $modes : [])),
            'channels' => self::options($channels),
            'widths' => self::options(get_wireless_ht_modes($if)),
        ];
    }

    private static function regulatory(): array {
        require_once 'xmlparse_attr.inc';
        $attributes = [];
        $xml = parse_xml_regdomain($attributes);
        $domains = [];
        foreach ($xml['regulatory-domains']['rd'] ?? [] as $key => $domain) {
            $domains[$attributes['regulatory-domains']['rd'][$key]['ID'] ?? $key] = $domain['name'] ?? $key;
        }
        $countries = [];
        foreach ($xml['country-codes']['country'] ?? [] as $key => $country) {
            $countries[$attributes['country-codes']['country'][$key]['ID'] ?? $key] = $country['name'] ?? $key;
        }
        return [$domains, $countries, $attributes['country-codes']['country'] ?? []];
    }

    private function state(): array {
        require_once 'interfaces.inc';
        require_once 'certs.inc';
        $items = [];
        foreach (get_configured_interface_with_descr(true) as $if => $label) {
            $config = config_get_path("interfaces/{$if}", []);
            if (!is_array($config['wireless'] ?? null)) {
                continue;
            }
            interface_sync_wireless_clones($config, false);
            $wireless = $config['wireless'] ?? [];
            $base = interface_get_wireless_base($config['if']);
            $item = ['key' => $if, 'label' => $label, 'iface' => $config['if'], 'base' => $base];
            foreach (self::TEXTS as $name) {
                $item[$name] = strval($wireless[$name] ?? '');
            }
            foreach (self::WPA_TEXTS as $name) {
                $item[$name] = strval($wireless['wpa'][$name] ?? '');
            }
            foreach (self::RADIUS as $name) {
                $item[$name] = strval($wireless[$name] ?? '');
            }
            foreach (self::SECRETS as $name => $path) {
                $item["has_{$name}"] = !empty(self::node($wireless, $path));
            }
            foreach (self::FLAGS + self::WPA_SWITCHES as $name => $path) {
                $item[$name] = self::node($wireless, $path) !== null;
            }
            $item['puremode'] = isset($wireless['puren']['enable'])
                ? '11n'
                : (isset($wireless['pureg']['enable']) ? '11g' : 'any');
            $item['persistcommonwireless'] = config_path_enabled('wireless/interfaces', $base);
            $items[] = $item + self::card($if);
        }
        [$domains, $countries] = $items ? self::regulatory() : [[], []];
        return [
            'items' => $items,
            'regdomains' => self::options($domains),
            'countries' => self::options($countries),
            'cas' => self::options(cert_build_list('ca', 'HTTPS')),
            'certs' => self::options(cert_build_list('cert', 'HTTPS')),
        ];
    }

    private function optional(array $item, string $key, array $choices): string {
        $value = $this->text($item, $key, 64);
        if ($value !== '' && !in_array($value, $choices, true)) {
            $this->reject("Invalid value for {$key}.");
        }
        return $value;
    }

    /** The pfSense page refuses a mode the card cannot hold next to its other clones. */
    private function check_mode(array $config, string $mode): void {
        $base = interface_get_wireless_base($config['if']);
        $count = does_interface_exist(interface_get_wireless_clone($base)) ? 1 : 0;
        foreach (config_get_path('wireless/clone', []) as $clone) {
            $count += ($clone['if'] ?? '') === $base ? 1 : 0;
        }
        if ($count <= 1 || ($config['wireless']['mode'] ?? '') === $mode) {
            return;
        }
        $config['wireless']['mode'] = $mode;
        $trial = get_real_interface($config['if']) . '_';
        if (!interface_wireless_clone($trial, $config)) {
            $this->reject('The mode cannot change: the card holds no more clones in that mode.');
        }
        pfSense_interface_destroy($trial);
    }

    protected function save_item(string $key, array $item): void {
        require_once 'interfaces.inc';
        require_once 'services.inc';
        require_once 'certs.inc';

        if (!array_key_exists($key, get_configured_interface_with_descr(true))) {
            $this->reject('Unknown interface.');
        }
        $old = config_get_path("interfaces/{$key}", []);
        if (!is_array($old['wireless'] ?? null)) {
            $this->reject('This is not a wireless interface.');
        }
        $config = $old;
        $card = self::card($key);
        [$domains, $countries, $country_attributes] = self::regulatory();

        $value = [];
        $value['mode'] = $this->choice($item, 'mode', ['bss', 'adhoc', 'hostap']);
        $value['standard'] = $this->text($item, 'standard', 16);
        $known = $card['standards'];
        if ($known ? !in_array($value['standard'], array_merge($known, [strval($old['wireless']['standard'] ?? '')]), true)
            : !preg_match('/^(11[a-z]{1,2}( Turbo)?)?$/D', $value['standard'])) {
            $this->reject('The card does not offer that wireless standard.');
        }
        $value['protmode'] = $this->optional($item, 'protmode', ['off', 'cts', 'rtscts']);
        $value['ssid'] = $this->text($item, 'ssid', 32);
        if ($value['mode'] === 'hostap' && $value['ssid'] === '') {
            $this->reject('An access point needs an SSID.');
        }
        $value['channel'] = $this->number($item, 'channel', 0, 255) ?: '0';
        $channel = (int) $value['channel'];
        if ($value['mode'] === 'hostap' && $channel === 0) {
            $this->reject('An access point needs a specific channel, not auto.');
        }
        if ((str_contains($value['standard'], '11na') || str_contains($value['standard'], '11a'))
            && $channel !== 0 && $channel < 15) {
            $this->reject('The channel is not valid for 802.11a or 802.11na.');
        }
        if (($value['standard'] === '11b' || $value['standard'] === '11g') && $channel > 14) {
            $this->reject('The channel is not valid for 802.11b or 802.11g.');
        }
        $widths = array_merge(['0', ''], array_column($card['widths'], 'value'));
        $value['channel_width'] = $this->text($item, 'channel_width', 16) ?: '0';
        if (!in_array($value['channel_width'], $widths, true) && !preg_match('/^ht\/?\d{2}[+-]?$/D', $value['channel_width'])) {
            $this->reject('Invalid channel width.');
        }
        $wme = ($item['wme'] ?? false) === true;
        if (str_contains($value['standard'], '11n')) {
            if (!$wme) {
                $this->reject('802.11n needs WME enabled.');
            }
        } elseif ($value['channel_width'] !== '0') {
            $this->reject('A channel width can only be chosen for 802.11n.');
        }
        $value['authmode'] = $this->text($item, 'authmode', 32);
        $value['distance'] = $this->number($item, 'distance', 0, 1000000);
        $value['regdomain'] = $this->optional($item, 'regdomain', array_map('strval', array_keys($domains)));
        $value['regcountry'] = $this->optional($item, 'regcountry', array_map('strval', array_keys($countries)));
        $value['reglocation'] = $this->optional($item, 'reglocation', ['indoor', 'outdoor', 'anywhere']);
        if ($value['regdomain'] !== '' && $value['regcountry'] !== '') {
            foreach ($country_attributes as $country) {
                if (($country['ID'] ?? '') === $value['regcountry']) {
                    $value['regdomain'] = $country['rd'][0]['REF'] ?? $value['regdomain'];
                }
            }
        }
        foreach (['diversity', 'txantenna', 'rxantenna'] as $antenna) {
            $value[$antenna] = $this->number($item, $antenna, 0, 2);
        }
        foreach ($value as $name => $text) {
            if ($text === '' && in_array($name, ['diversity', 'txantenna', 'rxantenna'], true)) {
                array_del_path($config, "wireless/{$name}");
            } else {
                array_set_path($config, "wireless/{$name}", $text);
            }
        }

        $wpa = [];
        $wpa['wpa_mode'] = $this->optional($item, 'wpa_mode', ['1', '2', '3']) ?: '2';
        $wpa['wpa_key_mgmt'] = $this->optional($item, 'wpa_key_mgmt', ['WPA-PSK', 'WPA-EAP', 'WPA-PSK WPA-EAP'])
            ?: 'WPA-PSK';
        $wpa['wpa_pairwise'] = $this->optional($item, 'wpa_pairwise', ['CCMP TKIP', 'CCMP', 'TKIP']) ?: 'CCMP';
        $wpa['wpa_group_rekey'] = $this->number($item, 'wpa_group_rekey', 1, 9999) ?: '60';
        $wpa['wpa_gmk_rekey'] = $this->number($item, 'wpa_gmk_rekey', 1, 9999) ?: '3600';
        if ((int) $wpa['wpa_group_rekey'] > (int) $wpa['wpa_gmk_rekey']) {
            $this->reject('Master key regeneration must be longer than group key rotation.');
        }
        $wpa['wpa_eap_client_mode'] = $this->optional($item, 'wpa_eap_client_mode', ['PEAP', 'TLS', 'TTLS']) ?: 'PEAP';
        $wpa['wpa_eap_inner_auth'] = $this->optional($item, 'wpa_eap_inner_auth', ['MSCHAPV2', 'MD5', 'PAP'])
            ?: 'MSCHAPV2';
        $wpa['wpa_eap_inner_id'] = $this->text($item, 'wpa_eap_inner_id', 128);
        $wpa['wpa_eap_ca'] = $this->optional($item, 'wpa_eap_ca', array_map('strval', array_keys(cert_build_list('ca', 'HTTPS'))));
        $wpa['wpa_eap_cert'] = $this->optional($item, 'wpa_eap_cert', array_map('strval', array_keys(cert_build_list('cert', 'HTTPS'))));
        foreach ($wpa as $name => $text) {
            array_set_path($config, "wireless/wpa/{$name}", $text);
        }

        foreach (['', '2'] as $n) {
            $address = $this->text($item, "auth_server_addr{$n}", 253);
            if ($address !== '' && !is_ipaddr($address) && !is_domain($address)) {
                $this->reject('A RADIUS server is an IP address or host name.');
            }
            array_set_path($config, "wireless/auth_server_addr{$n}", $address);
            array_set_path($config, "wireless/auth_server_port{$n}", $this->number($item, "auth_server_port{$n}", 1, 65535));
        }

        foreach (self::SECRETS as $name => $path) {
            $secret = $this->secret($item, $name, 128);
            if ($secret === '') {
                continue;
            }
            if ($name === 'passphrase' && (strlen($secret) < 8 || strlen($secret) > 63)) {
                $this->reject('The WPA passphrase is 8 to 63 characters long.');
            }
            if ($name !== 'passphrase' && str_contains($secret, '"')) {
                $this->reject('Passwords and shared secrets must not contain double quotes.');
            }
            array_set_path($config, "wireless/{$path}", $name === 'inner_password' ? base64_encode($secret) : $secret);
        }

        foreach (self::FLAGS as $name => $path) {
            if (($item[$name] ?? false) === true) {
                array_set_path($config, "wireless/{$path}", true);
            } elseif (self::node($config['wireless'], $path) !== null) {
                array_del_path($config, "wireless/{$path}");
            }
        }
        foreach (self::WPA_SWITCHES as $name => $path) {
            if (($item[$name] ?? false) === true) {
                array_set_path($config, "wireless/{$path}", true);
            } else {
                array_del_path($config, "wireless/{$path}");
            }
        }
        if (($item['wpa_enable'] ?? false) === true) {
            if (str_contains($wpa['wpa_key_mgmt'], 'WPA-PSK') && empty($config['wireless']['wpa']['passphrase'])) {
                $this->reject('A WPA passphrase is needed with a pre-shared key.');
            }
            if ($value['mode'] === 'bss' && $wpa['wpa_key_mgmt'] === 'WPA-EAP' && $wpa['wpa_eap_client_mode'] !== 'TLS'
                && ($wpa['wpa_eap_inner_id'] === '' || empty($config['wireless']['wpa']['wpa_eap_inner_password']))) {
                $this->reject('PEAP and TTLS need an inner identity and password.');
            }
        }

        $puremode = $this->optional($item, 'puremode', ['any', '11g', '11n']);
        array_del_path($config, 'wireless/pureg');
        array_del_path($config, 'wireless/puren');
        if ($puremode === '11g' || $puremode === '11n') {
            array_set_path($config, 'wireless/' . ($puremode === '11g' ? 'pureg' : 'puren') . '/enable', true);
        }
        if (str_ends_with($value['standard'], 'Turbo')) {
            array_set_path($config, 'wireless/turbo/enable', true);
        } else {
            array_del_path($config, 'wireless/turbo/enable');
        }

        $this->check_mode($old, $value['mode']);
        $base = interface_get_wireless_base($old['if']);
        if (($item['persistcommonwireless'] ?? false) === true) {
            if (!config_path_enabled('wireless/interfaces', $base)) {
                config_set_path("wireless/interfaces/{$base}", []);
            }
        } else {
            config_del_path("wireless/interfaces/{$base}");
        }
        interface_sync_wireless_clones($config, true);
        config_set_path("interfaces/{$key}", $config);
        pfoui_checked_write(fn () => $this->write_config('Wireless settings saved'));

        # Pending, in the format Apply reads. An earlier pending entry holds what is running, so it stays.
        $file = g_get('tmp_path') . '/.interfaces.apply';
        $pending = file_exists($file) ? unserialize_data(file_get_contents($file), []) : [];
        if (!isset($pending[$key])) {
            $pending[$key] = ['ifcfg' => $old, 'ppps' => config_get_path('ppps/ppp', [])];
            $pending[$key]['ifcfg']['realif'] = get_real_interface($key);
            file_put_contents($file, serialize($pending));
        }
        mark_subsystem_dirty('interfaces');
        configure_cron();
    }

    protected function delete_item(string $key): void {
        $this->reject('Wireless settings cannot be deleted.');
    }
}
