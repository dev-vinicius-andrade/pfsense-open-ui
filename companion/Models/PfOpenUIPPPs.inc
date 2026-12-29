<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

require_once __DIR__ . '/PfOpenUIIfTypesTrait.php';

/**
 * pfsense-open-ui: Interfaces > PPPs (PPP, PPPoE, PPTP, L2TP). Passwords, the L2TP secret and the SIM PIN are never
 * returned; an empty one keeps what is stored.
 */
class PfOpenUIPPPs extends Model {
    use PfOpenUIIfTypesTrait;

    private const FLAGS = [
        'vjcomp' => 'vjcomp', 'tcpmssfix' => 'tcpmssfix', 'shortseq' => 'shortseq', 'acfcomp' => 'acfcomp',
        'protocomp' => 'protocomp', 'multilink' => 'pppoe-multilink-over-singlelink', 'mtu_override' => 'mtu-override',
        'ondemand' => 'ondemand', 'uptime' => 'uptime',
    ];

    private const LINK_FIELDS = ['localip', 'subnet', 'gateway', 'bandwidth', 'mtu', 'mru', 'mrru'];

    private const PRESETS = [
        '0 0 1 * *' => 'monthly', '0 0 * * 0' => 'weekly', '0 0 * * *' => 'daily', '0 * * * *' => 'hourly',
    ];

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private function port_list(string $type): array {
        require_once 'interfaces.inc';
        global $pconfig;
        $pconfig = ['type' => $type];
        return build_ppps_link_list()['list'];
    }

    private function state(): array {
        require_once 'interfaces.inc';
        $items = [];
        foreach (config_get_path('ppps/ppp', []) as $ppp) {
            $ports = array_values(array_filter(explode(',', strval($ppp['ports'] ?? ''))));
            $parts = [];
            foreach (self::LINK_FIELDS as $field) {
                $parts[$field] = explode(',', strval($ppp[$field] ?? ''));
            }
            $links = [];
            foreach ($ports as $i => $port) {
                $link = ['port' => $port];
                foreach (self::LINK_FIELDS as $field) {
                    $link[$field] = strval($parts[$field][$i] ?? '');
                }
                $links[] = $link;
            }
            $type = strval($ppp['type'] ?? '');
            $item = [
                'key' => strval($ppp['ptpid'] ?? ''),
                'iface' => strval($ppp['if'] ?? ''),
                'type' => $type,
                'ports' => $ports,
                'links' => $links,
                'descr' => strval($ppp['descr'] ?? ''),
                'username' => strval($ppp['username'] ?? ''),
                'has_password' => !empty($ppp['password']),
                'has_secret' => !empty($ppp['secret']),
                'has_simpin' => !empty($ppp['simpin']),
                'idletimeout' => strval($ppp['idletimeout'] ?? ''),
                'service_name' => ($type === 'pppoe' && is_string($ppp['provider'] ?? null)) ? $ppp['provider'] : '',
                'null_service' => $type === 'pppoe' && isset($ppp['provider']) && $ppp['provider'] === true,
                'phone' => strval($ppp['phone'] ?? ''),
                'apn' => strval($ppp['apn'] ?? ''),
                'apnum' => strval($ppp['apnum'] ?? ''),
                'pin_wait' => strval($ppp['pin-wait'] ?? ''),
                'initstr' => strval(base64_decode(strval($ppp['initstr'] ?? ''))),
                'connect_timeout' => strval($ppp['connect-timeout'] ?? ''),
                'assigned' => $this->assigned_to(strval($ppp['if'] ?? '')),
            ];
            foreach (self::FLAGS as $name => $node) {
                $item[$name] = isset($ppp[$node]);
            }
            $items[] = $item + $this->reset_state($ppp);
        }
        return [
            'items' => $items,
            'serial_ports' => self::options($this->port_list('ppp')),
            'net_ports' => self::options($this->port_list('pppoe')),
            'if_pppoe' => config_path_enabled('system', 'use_if_pppoe'),
        ];
    }

    private function reset_state(array $ppp): array {
        $reset = [
            'reset_type' => strval($ppp['pppoe-reset-type'] ?? ''), 'reset_hour' => '', 'reset_minute' => '',
            'reset_date' => '', 'reset_preset' => '',
        ];
        $cron = $reset['reset_type'] === '' ? null : getMPDCRONSettings(strval($ppp['if'] ?? ''));
        $item = $cron['ITEM'] ?? null;
        if (!$item) {
            return $reset;
        }
        if ($reset['reset_type'] === 'preset') {
            $pattern = "{$item['minute']} {$item['hour']} {$item['mday']} {$item['month']} {$item['wday']}";
            $reset['reset_preset'] = self::PRESETS[$pattern] ?? '';
            return $reset;
        }
        $reset['reset_hour'] = $item['hour'] === '*' ? '' : strval($item['hour']);
        $reset['reset_minute'] = $item['minute'] === '*' ? '' : strval($item['minute']);
        if ($item['mday'] !== '*' && $item['month'] !== '*') {
            $reset['reset_date'] = "{$item['month']}/{$item['mday']}/" . date('Y');
        }
        return $reset;
    }

    /** The cron part of a PPPoE entry, in the shape handle_pppoe_reset() reads. */
    private function reset_post(array $item): array {
        $type = $this->choice($item, 'reset_type', ['', 'custom', 'preset']);
        $post = ['pppoe-reset-type' => $type];
        if ($type === 'custom') {
            $post['pppoe_resethour'] = $this->number($item, 'reset_hour', 0, 23);
            $post['pppoe_resetminute'] = $this->number($item, 'reset_minute', 0, 59);
            $date = $this->text($item, 'reset_date', 10);
            if ($date !== '') {
                if (
                    !preg_match('#^(\d{1,2})/(\d{1,2})/(\d{4})$#D', $date, $m) ||
                    !checkdate((int) $m[1], (int) $m[2], (int) $m[3]) || $m[3] < date('Y')
                ) {
                    $this->reject('The reset date is mm/dd/yyyy and not in a past year.');
                }
            }
            $post['pppoe_resetdate'] = $date;
        } elseif ($type === 'preset') {
            $post['pppoe_pr_preset_val'] = $this->choice($item, 'reset_preset', array_values(self::PRESETS));
        }
        return $post;
    }

    protected function save_item(string $key, array $item): void {
        require_once 'interfaces.inc';
        require_once 'services.inc';

        $index = $key === '' ? null : $this->index_of('ppps/ppp', 'ptpid', $key);
        $old = $index === null ? [] : config_get_path("ppps/ppp/{$index}", []);
        $type = $this->choice($item, 'type', ['ppp', 'pppoe', 'pptp', 'l2tp']);
        $tunnel = $type === 'pptp' || $type === 'l2tp';
        if ($old && $old['type'] !== $type && $this->assigned_to($old['if']) !== '') {
            $this->reject('The link type cannot change while the link is assigned as an interface.');
        }

        $links = is_array($item['links'] ?? null) ? array_values($item['links']) : [];
        if (!$links) {
            $this->reject('Choose at least one link interface.');
        }
        if (count($links) > 1 && ($type === 'ppp' || config_path_enabled('system', 'use_if_pppoe'))) {
            $this->reject('Multilink connections are not supported for this link type or driver.');
        }
        $allowed = $this->port_list($type);
        $data = [];
        $ports = [];
        foreach ($links as $link) {
            $link = is_array($link) ? $link : [];
            $port = $this->text($link, 'port', 64);
            if (!array_key_exists($port, $allowed) || in_array($port, $ports, true)) {
                $this->reject('Unknown link interface.');
            }
            $ports[] = $port;
            $data['bandwidth'][] = $this->number($link, 'bandwidth', 1, 100000000);
            $mtu = $this->number($link, 'mtu', 576, 9000);
            $data['mtu'][] = $mtu;
            $data['mru'][] = $this->number($link, 'mru', 576, 9000);
            $data['mrru'][] = $this->number($link, 'mrru', 576, 65535);
            if ($mtu !== '') {
                $parent = convert_real_interface_to_friendly_interface_name(get_parent_interface($port)[0] ?? '');
                $limit = $parent ? config_get_path("interfaces/{$parent}/mtu") : null;
                if ($limit && $mtu > $limit - 8) {
                    $this->reject("The MTU is too big for {$port} (at most " . ($limit - 8) . ').');
                }
            }
            if ($tunnel) {
                $local = $this->text($link, 'localip', 64);
                $remote = $this->text($link, 'gateway', 253);
                $bits = $this->number($link, 'subnet', 1, 32);
                if (!is_ipaddr($local) || $bits === '') {
                    $this->reject("A local IP address and subnet are needed for {$port}.");
                }
                if (!is_ipaddr($remote) && !is_hostname($remote)) {
                    $this->reject("A remote IP address or host name is needed for {$port}.");
                }
                $data['localip'][] = $local;
                $data['gateway'][] = $remote;
                $data['subnet'][] = $bits;
            }
        }

        $ptpid = $old ? $old['ptpid'] : interfaces_ptpid_next();
        $ppp = ['ptpid' => $ptpid, 'type' => $type, 'if' => $type . $ptpid, 'ports' => implode(',', $ports)];
        foreach ($data as $field => $values) {
            $ppp[$field] = implode(',', $values);
        }

        $ppp['username'] = $this->text($item, 'username');
        $password = $this->secret($item, 'password');
        $stored = strval($old['password'] ?? '');
        $ppp['password'] = $password !== '' ? base64_encode($password) : $stored;
        if ($type !== 'ppp' && ($ppp['username'] === '' || $ppp['password'] === '')) {
            $this->reject('User name and password are required.');
        }
        if ($type === 'l2tp' && ($item['clear_secret'] ?? false) !== true) {
            $secret = $this->secret($item, 'secret');
            $secret = $secret !== '' ? base64_encode($secret) : strval($old['secret'] ?? '');
            if ($secret !== '') {
                $ppp['secret'] = $secret;
            }
        }

        foreach (self::FLAGS as $name => $node) {
            if (($item[$name] ?? false) === true) {
                $ppp[$node] = true;
            }
        }
        $idle = $this->number($item, 'idletimeout', 0, 86400);
        if (isset($ppp['ondemand']) && !$idle) {
            $this->reject('Dial on demand needs an idle timeout.');
        }
        if ($idle !== '') {
            $ppp['idletimeout'] = $idle;
        }
        $descr = $this->text($item, 'descr', 200);
        if ($descr !== '') {
            $ppp['descr'] = $descr;
        }

        $reset = ['pppoe-reset-type' => ''];
        if ($type === 'ppp') {
            $ppp['phone'] = $this->text($item, 'phone', 64);
            if ($ppp['phone'] === '') {
                $this->reject('A phone number is required.');
            }
            # Chosen in the pfSense page's provider lists, which this UI does not have.
            foreach (['country', 'provider', 'providerplan'] as $kept) {
                if (isset($old[$kept])) {
                    $ppp[$kept] = $old[$kept];
                }
            }
            $initstr = $this->text($item, 'initstr');
            if ($initstr !== '') {
                $ppp['initstr'] = base64_encode($initstr);
            }
            $apn = $this->text($item, 'apn', 128);
            if ($apn !== '') {
                $ppp['apn'] = $apn;
                $ppp['apnum'] = $this->number($item, 'apnum', 0, 99);
            }
            $pin = ($item['clear_simpin'] ?? false) === true ? '' : $this->secret($item, 'simpin', 8);
            if ($pin === '' && ($item['clear_simpin'] ?? false) !== true) {
                $pin = strval($old['simpin'] ?? '');
            }
            if ($pin !== '') {
                if (!ctype_digit($pin)) {
                    $this->reject('The SIM PIN is a number.');
                }
                $ppp['simpin'] = $pin;
                $ppp['pin-wait'] = $this->number($item, 'pin_wait', 0, 600);
            }
            $timeout = $this->number($item, 'connect_timeout', 1, 3600);
            if ($timeout !== '') {
                $ppp['connect-timeout'] = $timeout;
            }
        } elseif ($type === 'pppoe') {
            $service = $this->text($item, 'service_name', 128);
            $null_service = ($item['null_service'] ?? false) === true;
            if ($service !== '' && $null_service) {
                $this->reject('Do not give both a service name and the NULL service name.');
            }
            $ppp['provider'] = $service !== '' ? $service : $null_service;
            $reset = $this->reset_post($item);
            if ($reset['pppoe-reset-type'] !== '') {
                $ppp['pppoe-reset-type'] = $reset['pppoe-reset-type'];
            }
        }

        # Also removes the reset job when the type or the choice changed.
        if ($old && $old['if'] !== $ppp['if']) {
            handle_pppoe_reset(['ptpid' => $ptpid, 'type' => $old['type']]);
        }
        handle_pppoe_reset($reset + ['ptpid' => $ptpid, 'type' => $type]);
        if ($index === null) {
            config_set_path('ppps/ppp/', $ppp);
        } else {
            config_set_path("ppps/ppp/{$index}", $ppp);
        }
        pfoui_checked_write(fn () => $this->write_config('PPP interface saved'));
        configure_cron();

        $assigned = $this->assigned_to($ppp['if']);
        if ($assigned !== '') {
            interface_ppps_configure($assigned);
        }
    }

    protected function delete_item(string $key): void {
        require_once 'interfaces.inc';
        require_once 'services.inc';

        $index = $this->index_of('ppps/ppp', 'ptpid', $key);
        $ppp = config_get_path("ppps/ppp/{$index}", []);
        if ($this->assigned_to($ppp['if']) !== '') {
            $this->reject('This link cannot be deleted while it is assigned as an interface.');
        }
        handle_pppoe_reset(['ptpid' => $ppp['ptpid'], 'type' => $ppp['type']]);
        config_del_path("ppps/ppp/{$index}");
        pfoui_checked_write(fn () => $this->write_config('PPP interface deleted'));
        configure_cron();
    }
}
