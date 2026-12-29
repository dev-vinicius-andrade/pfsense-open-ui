<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once 'RESTAPI/autoloader.inc';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/**
 * pfsense-open-ui: System > User Manager > Settings, saved like system_usermanager_settings.php does.
 * PATCH `input`: the settings, or {test: <server name>} to test an LDAP server without saving.
 */
class PfOpenUIUserSettings extends Model {
    use PfOpenUIJsonTrait;

    /** The outcome of the last LDAP test. */
    private ?array $test = null;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private static function load_pfsense(): void {
        require_once 'auth.inc';
    }

    protected function state(): array {
        self::load_pfsense();
        global $auth_password_hash_types;

        $servers = [];
        foreach (auth_get_authserver_list() as $name => $server) {
            $servers[] = ['name' => (string) $name, 'type' => (string) ($server['type'] ?? '')];
        }

        return [
            'session_timeout' => (string) config_get_path('system/webgui/session_timeout', ''),
            'authmode' => (string) config_get_path('system/webgui/authmode', 'Local Database'),
            'pwhash' => (string) config_get_path('system/webgui/pwhash', 'bcrypt'),
            'shellauth' => config_path_enabled('system/webgui', 'shellauth'),
            'auth_refresh_time' => (string) config_get_path('system/webgui/auth_refresh_time', ''),
            'servers' => $servers,
            'hash_types' => array_keys($auth_password_hash_types),
            'test' => $this->test,
        ];
    }

    private function server(array $input, string $key): array {
        $name = $this->text($input, $key, 128);
        $servers = auth_get_authserver_list();
        if (!array_key_exists($name, $servers)) {
            $this->reject('Unknown authentication server.');
        }
        return [$name, auth_get_authserver($name)];
    }

    protected function save(array $input): void {
        self::load_pfsense();
        global $auth_password_hash_types;

        if (array_key_exists('test', $input)) {
            [, $server] = $this->server($input, 'test');
            if (($server['type'] ?? '') !== 'ldap') {
                $this->reject('Only LDAP servers can be tested.');
            }
            $connection = (bool) ldap_test_connection($server);
            $bind = $connection && ldap_test_bind($server);
            $units = $bind ? ldap_get_user_ous(true, $server) : [];
            $this->test = [
                'connection' => $connection,
                'bind' => (bool) $bind,
                'units' => is_array($units) ? array_values(array_map('strval', $units)) : [],
            ];
            return;
        }

        $timeout = $this->number($input, 'session_timeout', 0, 525600);
        $refresh = $this->number($input, 'auth_refresh_time', 0, 3600);
        [$authmode, $server] = $this->server($input, 'authmode');
        $hash = $this->choice($input, 'pwhash', array_keys($auth_password_hash_types));
        $shellauth = !empty($input['shellauth']);

        if (($server['type'] ?? '') === 'radius' && !isset($server['radius_auth_port'])) {
            $this->reject('The RADIUS server must provide the authentication service.');
        }
        if (($server['type'] ?? '') === 'ldap' && empty($server['ldap_pam_groupdn']) && $shellauth) {
            $this->reject('The LDAP server needs a Shell Authentication Group DN for shell authentication.');
        }

        // 0 means "never expire", so only an empty value removes the setting.
        if ($timeout === '') {
            config_del_path('system/webgui/session_timeout');
        } else {
            config_set_path('system/webgui/session_timeout', (int) $timeout);
        }
        if ($refresh === '') {
            config_del_path('system/webgui/auth_refresh_time');
        } else {
            config_set_path('system/webgui/auth_refresh_time', (int) $refresh);
        }
        config_set_path('system/webgui/authmode', $authmode);
        config_set_path('system/webgui/pwhash', $hash);
        if ($shellauth) {
            config_set_path('system/webgui/shellauth', true);
        } else {
            config_del_path('system/webgui/shellauth');
        }
        pfoui_write_config('User Manager settings saved through pfsense-open-ui');
        set_pam_auth();
    }
}
