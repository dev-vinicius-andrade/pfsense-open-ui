<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > Auto Config Backup > Restore and Backup Now, with the functions of those pages.
 */
class PfOpenUIAutoConfigBackup extends Model {
    private const ACTIONS = [
        'list', 'view', 'download', 'restore', 'delete', 'backup_now', 'device_key', 'change_key',
    ];

    public StringField $action;
    public StringField $revision;
    public StringField $device_key;
    public StringField $reason;
    public StringField $result;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->action = new StringField(required: true, choices: self::ACTIONS);
        $this->revision = new StringField(default: '', allow_empty: true);
        $this->device_key = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            help_text: 'Another device\'s key to search; empty: this one. For `change_key`, empty makes a new one.',
        );
        $this->reason = new StringField(default: '', allow_empty: true, maximum_length: 900);
        $this->result = new StringField(
            default: null,
            allow_null: true,
            read_only: true,
            maximum_length: 268435456,
            help_text: 'The answer, as JSON.',
        );

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    private function refuse(string $message): never {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_ACB_REFUSED');
    }

    private function fail(string $message): never {
        throw new ServerError(message: $message, response_id: 'PFOPENUI_ACB_FAILED');
    }

    private function key(): string {
        $key = $this->device_key->value;
        if ($key === '') {
            return get_acb_device_key() ?? $this->fail('Unable to locate or generate a valid device key.');
        }
        if (!is_valid_acb_device_key($key) or !preg_match('/^[0-9a-fA-F]{64}\z/', $key)) {
            $this->refuse('Invalid Device Key value.');
        }
        return $key;
    }

    private function revision(): string {
        $revision = $this->revision->value;
        if (!preg_match('/^[0-9A-Za-z :.,+-]{1,64}\z/', $revision) or !is_valid_acb_revision($revision)) {
            $this->refuse('Invalid revision.');
        }
        return $revision;
    }

    /** Fetches and decrypts one entry with the stored password, and checks its checksum. */
    private function fetch(): string {
        $password = config_get_path('system/acb/encryption_password');
        if (!$password) {
            $this->refuse('No encryption password has been set.');
        }
        [$encrypted, , $errno] = acb_backup_get($this->key(), $this->revision());
        if ($errno or !str_contains((string) $encrypted, '++++')) {
            $this->fail('Unable to get the backup revision from the AutoConfigBackup service.');
        }
        [$config, , $sha256, $errors] = acb_backup_decrypt($encrypted, $password);
        if ($errors) {
            $this->fail(implode(' ', $errors));
        }
        if ($sha256 != '0' and $sha256 != '' and hash('sha256', $config) !== $sha256) {
            $this->fail('SHA256 values do not match.');
        }
        return $config;
    }

    public function _create(): void {
        require_once 'acb.inc';
        $result = [];

        switch ($this->action->value) {
            case 'list':
                if (!acb_check_dns()) {
                    $this->fail('The AutoConfigBackup service cannot be resolved.');
                }
                # The stock parser warns about lines it cannot read; warnings must not reach the answer.
                ob_start();
                $entries = array_map(
                    fn(array $entry) => [
                        'revision' => $entry['time'],
                        'time' => html_entity_decode($entry['localtime']),
                        'reason' => html_entity_decode($entry['reason'], ENT_QUOTES),
                    ],
                    acb_backup_list($this->key()),
                );
                ob_end_clean();
                $result = [
                    'entries' => config_get_path('system/acb/reverse') === 'yes' ? array_reverse($entries) : $entries,
                    'staged' => count(glob(g_get('acbbackuppath') . '*.form')),
                ];
                break;
            case 'view':
                $result = ['content' => PfOpenUIConfigHistory::redact($this->fetch())];
                break;
            case 'download':
                $result = [
                    'filename' => 'config-backup-acb-' . config_get_path('system/hostname') . '.' .
                        config_get_path('system/domain') . '-' . acb_time_shift($this->revision(), 'YmdHis') . '.xml',
                    'content' => base64_encode($this->fetch()),
                ];
                break;
            case 'restore':
                $config = $this->fetch();
                $path = tempnam('/tmp', 'pfoui-acb-');
                if (!$path or file_put_contents($path, $config) === false) {
                    $this->fail('The backup could not be stored.');
                }
                try {
                    ob_start();
                    $restored = config_restore($path, sprintf('AutoConfigBackup revision %s', $this->revision()));
                    ob_end_clean();
                } finally {
                    unlink_if_exists($path);
                }
                if (!$restored) {
                    $this->fail('Unable to revert to the selected configuration backup revision.');
                }
                $result = ['restored' => true];
                break;
            case 'delete':
                $result = ['message' => html_entity_decode(acb_backup_delete($this->key(), $this->revision()))];
                break;
            case 'backup_now':
                global $acb_force_file, $acb_last_backup_file;
                $reason = $this->reason->value;
                if (!acb_enabled()) {
                    $this->refuse('AutoConfigBackup is disabled.');
                }
                if (is_acb_ignored_reason($reason)) {
                    $this->refuse('Reason text contains keywords ignored by AutoConfigBackup.');
                }
                touch($acb_force_file);
                $reason = $reason === '' ? 'Backup invoked via Auto Config Backup.' : $reason;
                if (!pfoui_write_config($reason . '-MaNuAlBaCkUp')) {
                    $this->fail('Backup not completed.');
                }
                config_read_file(true);
                unlink_if_exists($acb_last_backup_file);
                $result = ['queued' => true];
                break;
            case 'device_key':
                $result = ['device_key' => get_acb_device_key()];
                break;
            case 'change_key':
                $old = get_acb_device_key();
                $new = $this->device_key->value === '' ? acb_generate_device_key() : $this->key();
                if (!$new) {
                    $this->fail('A new key could not be generated.');
                }
                config_set_path('system/acb/device_key', $new);
                pfoui_write_config(sprintf('Changed the AutoConfigBackup device key from %s to %s', $old, $new));
                $result = ['device_key' => $new];
                break;
        }

        $this->result->value = json_encode($result, JSON_INVALID_UTF8_SUBSTITUTE);
    }
}
