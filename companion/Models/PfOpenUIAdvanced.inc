<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Dispatchers\WebGUIRestartDispatcher;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the System > Advanced pages the REST API does not cover. Each page is read and saved with the same
 * functions as the stock page, which write every setting of the page at once: so the current values are read first,
 * the sent ones replace them, and the whole form is saved.
 *
 * `values` is a JSON object with the settings to change; without it the page is only read. Secrets are never returned:
 * `<name>_set` says whether one is stored, and a secret that is not sent is kept.
 */
class PfOpenUIAdvanced extends Model {
    public StringField $page;
    public StringField $values;
    public StringField $test;
    public StringField $result;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->page = new StringField(
            required: true,
            choices: ['admin', 'firewall', 'network', 'misc', 'notifications'],
        );
        $this->values = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            maximum_length: 65536,
        );
        $this->test = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            choices: ['', 'smtp', 'telegram', 'pushover', 'slack'],
        );
        $this->result = new StringField(default: '', allow_empty: true, read_only: true, maximum_length: 262144);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        $page = $this->page->value;
        $test = $this->test->value;
        $sent = [];

        if ($this->values->value !== '') {
            $sent = json_decode($this->values->value, true);
            if (!is_array($sent)) {
                $this->refuse('`values` must be a JSON object.');
            }
        }

        # The stock functions may print; nothing of that belongs in the response.
        ob_start();
        try {
            $this->load($page);
            $extra = [];
            if ($sent or $test !== '') {
                $values = $this->merge($page, $sent);
                $extra = match ($page) {
                    'admin' => $this->save_admin($values),
                    'firewall' => $this->save_firewall($values),
                    'network' => $this->save_network($values),
                    'misc' => $this->save_misc($values, $sent),
                    'notifications' => $this->save_notifications($values, $sent, $test),
                };
            }
            $current = $this->hide_secrets($page, $this->current_values($page));
        } finally {
            ob_end_clean();
        }

        $this->result->value = json_encode(['values' => $current] + $extra);
    }

    private function refuse(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_ADVANCED_INVALID');
    }

    private function check_errors(mixed $errors): void {
        if (!empty($errors)) {
            $this->refuse(strip_tags(implode(' ', $errors)));
        }
    }

    private function load(string $page): void {
        # `page` is one of the field's choices.
        require_once "/usr/local/pfSense/include/www/system_advanced_{$page}.inc";
        if ($page === 'notifications') {
            require_once 'notices.inc';
        }
    }

    /**
     * The settings of each page: `bool`, `int` (a string of digits, empty for the default), `text`, `secret`,
     * `list` (of interfaces) or the list of values a setting can have.
     */
    private function schema(string $page): array {
        global $pushover_sounds;

        return match ($page) {
            'admin' => [
                'max_procs' => 'int', 'disablehttpredirect' => 'bool', 'disablehsts' => 'bool',
                'ocsp_staple' => 'bool', 'loginautocomplete' => 'bool', 'quietlogin' => 'bool', 'roaming' => 'bool',
                'noantilockout' => 'bool', 'nodnsrebindcheck' => 'bool', 'althostnames' => 'text',
                'nohttpreferercheck' => 'bool', 'pagenamefirst' => 'bool', 'enableserial' => 'bool',
                'serialspeed' => ['115200', '57600', '38400', '19200', '14400', '9600'],
                'primaryconsole' => ['video', 'serial'], 'sshguard_threshold' => 'int',
                'sshguard_blocktime' => 'int', 'sshguard_detection_time' => 'int', 'sshguard_whitelist' => 'text',
            ],
            'firewall' => [
                'scrubnodf' => 'bool', 'scrubrnid' => 'bool', 'disablescrub' => 'bool',
                'optimization' => ['normal', 'high-latency', 'aggressive', 'conservative'],
                'statepolicy' => ['', 'if-bound', 'floating'], 'disable_auto_floating_states' => 'bool',
                'disablefilter' => 'bool', 'adaptivestart' => 'int', 'adaptiveend' => 'int', 'maximumstates' => 'int',
                'maximumtableentries' => 'int', 'maximumfrags' => 'int', 'bypassstaticroutes' => 'bool',
                'disablevpnrules' => 'bool', 'disablereplyto' => 'bool', 'disablenegate' => 'bool',
                'no_apipa_block' => 'bool', 'allow_nat64_prefix_override' => 'bool', 'aliasesresolveinterval' => 'int',
                'checkaliasesurlcert' => 'bool', 'bogonsinterval' => ['', 'monthly', 'weekly', 'daily'],
                'natreflection' => ['disable', 'proxy', 'purenat'], 'reflectiontimeout' => 'int',
                'enablebinatreflection' => 'bool', 'enablenatreflectionhelper' => 'bool', 'tftpinterface' => 'list',
                'vpn_scrubnodf' => 'bool', 'vpn_fragment_reassemble' => 'bool', 'maxmss_enable' => 'bool',
                'maxmss' => 'int',
            ] + array_fill_keys(self::TIMEOUTS, 'int'),
            'network' => [
                'dhcpbackend' => ['isc', 'kea'], 'ignoreiscwarning' => 'bool', 'radvddebug' => 'bool',
                'dhcp6debug' => 'bool', 'dhcp6norelease' => 'bool', 'global-v6duid' => 'text', 'ipv6allow' => 'bool',
                'ipv6nat_enable' => 'bool', 'ipv6nat_ipaddr' => 'text', 'prefer_ipv4' => 'bool',
                'ipv6dontcreatelocaldns' => 'bool', 'hnaltqenable' => 'bool', 'disablechecksumoffloading' => 'bool',
                'disablesegmentationoffloading' => 'bool', 'disablelargereceiveoffloading' => 'bool',
                'sharednet' => 'bool', 'ip_change_kill_states' => 'bool', 'use_if_pppoe' => 'bool',
            ],
            'misc' => [
                'proxyurl' => 'text', 'proxyport' => 'int', 'proxyuser' => 'text', 'proxypass' => 'secret',
                'lb_use_sticky' => 'bool', 'srctrack' => 'int', 'powerd_enable' => 'bool',
                'powerd_ac_mode' => ['hadp', 'adp', 'min', 'max'], 'powerd_battery_mode' => ['hadp', 'adp', 'min', 'max'],
                'powerd_normal_mode' => ['hadp', 'adp', 'min', 'max'], 'hwpstate' => 'bool',
                'hwpstate_control_level' => ['', '0', '1'], 'hwpstate_epp' => 'int',
                'crypto_hardware' => ['', 'aesni', 'cryptodev', 'aesni_cryptodev'],
                'thermal_hardware' => ['', 'coretemp', 'amdtemp'], 'pti_disabled' => 'bool',
                'mds_disable' => ['', '0', '1', '2', '3'], 'schedule_states' => 'bool',
                'remove_failover_states_default' => ['', 'all', 'policy', 'addrfamily'], 'keep_failover_states' => 'bool',
                'gw_down_kill_states' => ['', 'none', 'down', 'all'], 'skip_rules_gw_down' => 'bool',
                'dpinger_dont_add_static_routes' => 'bool', 'use_mfs_tmpvar' => 'bool', 'use_mfs_tmp_size' => 'int',
                'use_mfs_var_size' => 'int', 'rrdbackup' => 'int', 'dhcpbackup' => 'int', 'logsbackup' => 'int',
                'captiveportalbackup' => 'int', 'harddiskstandby' => 'int', 'php_memory_limit' => 'int',
                'do_not_send_uniqueid' => 'bool',
            ],
            'notifications' => [
                'cert_enable_notify' => 'bool', 'revoked_cert_ignore_notify' => 'bool', 'certexpiredays' => 'int',
                'consolebell' => 'bool', 'disablebeep' => 'bool', 'enable_telegram' => 'bool', 'api' => 'secret',
                'chatid' => 'text', 'enable_pushover' => 'bool', 'pushoverapikey' => 'secret',
                'pushoveruserkey' => 'secret', 'pushoversound' => array_keys((array) $pushover_sounds),
                'pushoverpriority' => ['-2', '-1', '0', '1', '2'], 'pushoverretry' => 'int', 'pushoverexpire' => 'int',
                'enable_slack' => 'bool', 'slack_api' => 'secret', 'slack_channel' => 'text',
            ],
        };
    }

    private const TIMEOUTS = [
        'tcpfirsttimeout', 'tcpopeningtimeout', 'tcpestablishedtimeout', 'tcpclosingtimeout', 'tcpfinwaittimeout',
        'tcpclosedtimeout', 'tcptsdifftimeout', 'sctpfirsttimeout', 'sctpopeningtimeout', 'sctpestablishedtimeout',
        'sctpclosingtimeout', 'sctpclosedtimeout', 'udpfirsttimeout', 'udpsingletimeout', 'udpmultipletimeout',
        'icmpfirsttimeout', 'icmperrortimeout', 'otherfirsttimeout', 'othersingletimeout', 'othermultipletimeout',
    ];

    /** The current values of a page, typed as in the schema. Secrets are included: see hide_secrets(). */
    private function current_values(string $page): array {
        $schema = $this->schema($page);
        $source = $this->source($page);
        $values = [];
        foreach ($schema as $name => $type) {
            $value = $source[$name] ?? null;
            if ($type === 'bool') {
                $values[$name] = (bool) $value;
            } elseif ($type === 'list') {
                $values[$name] = array_values(array_filter((array) $value, fn($item) => $item !== ''));
            } else {
                $values[$name] = (string) ($value ?? '');
            }
        }
        return $values;
    }

    private function source(string $page): array {
        $enabled = fn(string $path, string $key) => config_path_enabled($path, $key);
        $system = fn(string $key, mixed $default = null) => config_get_path("system/{$key}", $default);

        if ($page === 'admin') {
            $webgui = fn(string $key, mixed $default = null) => config_get_path("system/webgui/{$key}", $default);
            $values = [
                'max_procs' => $webgui('max_procs'),
                'ocsp_staple' => $enabled('system/webgui', 'ocsp-staple'),
                'roaming' => $webgui('roaming', 'enabled') === 'enabled',
                'althostnames' => $webgui('althostnames'),
                'enableserial' => $enabled('system', 'enableserial'),
                'serialspeed' => $system('serialspeed', '115200'),
                'primaryconsole' => $system('primaryconsole', 'video'),
                'sshguard_threshold' => $system('sshguard_threshold'),
                'sshguard_blocktime' => $system('sshguard_blocktime'),
                'sshguard_detection_time' => $system('sshguard_detection_time'),
                'sshguard_whitelist' => $system('sshguard_whitelist'),
            ];
            foreach (
                ['disablehttpredirect', 'disablehsts', 'loginautocomplete', 'quietlogin', 'noantilockout',
                    'nodnsrebindcheck', 'nohttpreferercheck', 'pagenamefirst'] as $key
            ) {
                $values[$key] = $enabled('system/webgui', $key);
            }
            return $values;
        }

        if ($page === 'firewall') {
            $values = getSystemAdvancedFirewall();
            $values['optimization'] = $values['optimization'] ?: 'normal';
            $values['disablefilter'] = $enabled('system', 'disablefilter');
            foreach (
                ['scrubnodf', 'scrubrnid', 'disablescrub', 'disable_auto_floating_states', 'enablebinatreflection',
                    'enablenatreflectionhelper'] as $key
            ) {
                $values[$key] = $enabled('system', $key);
            }
            $values['natreflection'] = $enabled('system', 'disablenatreflection')
                ? 'disable'
                : ($enabled('system', 'enablenatreflectionpurenat') ? 'purenat' : 'proxy');
            return $values;
        }

        if ($page === 'network') {
            $values = getAdvancedNetwork();
            $values['ipv6nat_ipaddr'] = config_get_path('diag/ipv6nat/ipaddr');
            $values['global-v6duid'] = $system('global-v6duid');
            return $values;
        }

        if ($page === 'misc') {
            $values = getSystemAdvancedMisc();
            foreach (['rrdbackup', 'dhcpbackup', 'logsbackup', 'captiveportalbackup'] as $key) {
                $values[$key] = $system($key);
            }
            return $values;
        }

        $values = getAdvancedNotifications();
        $values['consolebell'] = $values['consolebell'] === 'enabled';
        $values['certexpiredays'] ??= g_get('default_cert_expiredays');
        $values['pushoversound'] ??= 'devicedefault';
        $values['pushoverpriority'] ??= '0';
        return $values;
    }

    private function hide_secrets(string $page, array $values): array {
        foreach ($this->schema($page) as $name => $type) {
            if ($type === 'secret') {
                $values["{$name}_set"] = $values[$name] !== '';
                unset($values[$name]);
            }
        }
        return $values;
    }

    /** The current values with the sent ones, each checked against the schema. */
    private function merge(string $page, array $sent): array {
        $schema = $this->schema($page);
        $values = $this->current_values($page);
        foreach ($sent as $name => $value) {
            if (!isset($schema[$name])) {
                $this->refuse("Unknown setting: " . preg_replace('/[^a-zA-Z0-9_\-]/', '', (string) $name));
            }
            $type = $schema[$name];
            if ($type === 'bool') {
                $valid = is_bool($value);
            } elseif ($type === 'list') {
                $interfaces = array_keys(config_get_path('interfaces', []));
                $valid = is_array($value) && !array_diff($value, $interfaces);
            } else {
                $valid = is_string($value) && strlen($value) <= 1024 && !preg_match('/[\x00-\x1f\x7f]/', $value);
                if ($valid and $type === 'int') {
                    $valid = (bool) preg_match('/^\d{0,10}$/', $value);
                } elseif ($valid and is_array($type)) {
                    $valid = in_array($value, $type, true);
                }
            }
            if (!$valid) {
                $this->refuse("Invalid value for {$name}.");
            }
            $values[$name] = $value;
        }
        return $values;
    }

    /** The values as the stock form posts them: `yes` for a ticked box, empty otherwise. */
    private function form(array $values): array {
        return array_map(fn($value) => is_bool($value) ? ($value ? 'yes' : '') : $value, $values);
    }

    /** Some settings are read with isset(), so an unticked box has to be left out. */
    private function drop_unset(array $form, array $names): array {
        foreach ($names as $name) {
            if ($form[$name] === '') {
                unset($form[$name]);
            }
        }
        return $form;
    }

    private function save_admin(array $values): array {
        $post = $this->form($values);
        $webgui = fn(string $key) => config_get_path("system/webgui/{$key}");

        # Not part of this endpoint: sent back as they are, so they do not change.
        $post['webguiproto'] = $webgui('protocol');
        $post['webguiport'] = $webgui('port') ?? '';
        $post['ssl-certref'] = $webgui('ssl-certref') ?? '';
        $post['disableconsolemenu'] = config_path_enabled('system', 'disableconsolemenu') ? 'yes' : '';
        $post['enablesshd'] = config_path_enabled('system/ssh') ? 'yes' : '';
        $post['sshport'] = config_get_path('system/ssh/port') ?? '';
        $post['sshdkeyonly'] = config_get_path('system/ssh/sshdkeyonly') ?? '';
        $post['sshdagentforwarding'] = config_path_enabled('system/ssh', 'sshdagentforwarding') ? 'yes' : '';

        # Names of the stock form.
        $post['webgui-redirect'] = $post['disablehttpredirect'];
        $post['webgui-hsts'] = $post['disablehsts'];
        $post['ocsp-staple'] = $post['ocsp_staple'];
        $post['webgui-login-messages'] = $post['quietlogin'];

        $i = 0;
        foreach (preg_split('/\s+/', $values['sshguard_whitelist'], -1, PREG_SPLIT_NO_EMPTY) as $network) {
            [$address, $bits] = array_pad(explode('/', $network, 2), 2, '');
            $post["address{$i}"] = $address;
            $post["address_subnet{$i}"] = $bits;
            $i++;
        }

        # Not asked for JSON: that way restarting the web server is left to us, after the response.
        $saved = doAdvancedAdminPOST($post);
        $this->check_errors($saved['input_errors']);
        if ($saved['restartui']) {
            (new WebGUIRestartDispatcher(async: true))->spawn_process();
        }
        return ['restarting' => (bool) $saved['restartui']];
    }

    private function save_firewall(array $values): array {
        $post = $this->form($values);
        $post['rfc959workaround'] = config_path_enabled('system', 'rfc959workaround') ? 'yes' : '';
        $post = $this->drop_unset($post, ['disable_auto_floating_states']);
        # Asked for JSON, the stock functions do not flush output, which would send the response too early.
        $saved = json_decode(saveSystemAdvancedFirewall($post, true), true);
        $this->check_errors($saved['input_errors'] ?? null);
        return [];
    }

    private function save_network(array $values): array {
        if ($values['global-v6duid'] !== '' and !preg_match('/^[0-9a-fA-F:\-]+$/', $values['global-v6duid'])) {
            $this->refuse('A valid DUID must be specified.');
        }
        $post = $this->drop_unset($this->form($values), [
            'radvddebug', 'dhcp6debug', 'dhcp6norelease', 'disablechecksumoffloading',
            'disablesegmentationoffloading', 'disablelargereceiveoffloading',
        ]);
        $saved = json_decode((string) saveAdvancedNetworking($post, true), true);
        # The stock function returns nothing when the input is refused.
        if ($saved === null) {
            $this->refuse(
                'The firewall refused these settings. Check the IPv6 NAT address and the DUID. Allowing IPv6 with ' .
                'bogon blocking also needs a larger "Firewall Maximum Table Entries" (Firewall & NAT).',
            );
        }
        return ['reboot_required' => (bool) $saved['show_reboot_msg']];
    }

    private function save_misc(array $values, array $sent): array {
        $post = $this->form($values);

        $password = $sent['proxypass'] ?? '';
        if ($values['proxyuser'] !== '' and $password === '' and config_get_path('system/proxypass', '') !== '') {
            $password = DMYPWD;
        }
        $post['proxypass'] = $post['proxypass_confirm'] = $password;
        $post['pkg_nochecksig'] = config_path_enabled('system', 'pkg_nochecksig') ? 'yes' : '';

        $saved = json_decode(saveSystemAdvancedMisc($post, true), true);
        $this->check_errors($saved['input_errors'] ?? null);
        return ['reboot_required' => !empty($saved['reboot-ramdisks']) or !empty($saved['reboot-hwpstate'])];
    }

    private function save_notifications(array $values, array $sent, string $test): array {
        $post = $this->form($values);
        foreach (['api', 'pushoverapikey', 'pushoveruserkey', 'slack_api'] as $name) {
            $post[$name] = $sent[$name] ?? $values[$name];
        }

        # The e-mail settings are saved through the REST API's own endpoint; sent back as they are.
        $smtp = fn(string $key, mixed $default = '') => config_get_path("notifications/smtp/{$key}", $default);
        $post['disable_smtp'] = config_path_enabled('notifications/smtp', 'disable') ? 'yes' : '';
        $post['smtpipaddress'] = $smtp('ipaddress');
        $post['smtpport'] = $smtp('port');
        $post['smtptimeout'] = $smtp('timeout');
        $post['smtpnotifyemailaddress'] = $smtp('notifyemailaddress');
        $post['smtpfromaddress'] = $smtp('fromaddress');
        $post['smtpusername'] = $smtp('username');
        $post['smtppassword'] = DMYPWD;
        $post['smtpauthmech'] = $smtp('authentication_mechanism', 'PLAIN') ?: 'PLAIN';
        if (config_path_enabled('notifications/smtp', 'ssl')) {
            $post['smtpssl'] = 'yes';
        }
        if ($smtp('sslvalidate') !== 'disabled') {
            $post['sslvalidate'] = 'yes';
        }

        $post['save'] = 'Save';
        if ($test !== '') {
            $post["test-{$test}"] = 'Test';
        }

        $saved = json_decode(saveAdvancedNotifications($post, true), true);
        $this->check_errors($saved['input_errors'] ?? null);
        if ($test === '') {
            return [];
        }
        return ['test' => [
            'ok' => ($saved['test_class'] ?? '') === 'success',
            'message' => strip_tags((string) ($saved['test_result'] ?? '')),
        ]];
    }
}
