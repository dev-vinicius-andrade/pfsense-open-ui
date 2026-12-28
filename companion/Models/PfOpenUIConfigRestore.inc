<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Dispatchers\SystemRebootDispatcher;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: restores a configuration with the same function as Diagnostics > Backup & Restore. A full restore
 * reboots the firewall, like that page does.
 */
class PfOpenUIConfigRestore extends Model {
    public StringField $content;
    public StringField $passphrase;
    public StringField $area;
    public BooleanField $rebooting;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->content = new StringField(
            required: true,
            write_only: true,
            sensitive: true,
            maximum_length: 268435456,
            help_text: 'The text of the backup file.',
        );
        $this->passphrase = new StringField(default: '', allow_empty: true, write_only: true, sensitive: true);
        $this->area = new StringField(default: '', allow_empty: true, help_text: 'One section, or empty for all.');
        $this->rebooting = new BooleanField(default: false, read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        require_once '/usr/local/pfSense/include/www/backup.inc';
        set_time_limit(0);

        $area = $this->area->value;
        if ($area !== '' and !preg_match('/^[a-z0-9]+$/', $area)) {
            throw new ValidationError(message: 'Unknown restore area.', response_id: 'PFOPENUI_RESTORE_BAD_AREA');
        }

        $passphrase = $this->passphrase->value;
        $upload = tempnam('/tmp', 'pfoui-restore-');
        if (!$upload or file_put_contents($upload, $this->content->value) === false) {
            throw new ServerError(message: 'The file could not be stored.', response_id: 'PFOPENUI_RESTORE_NO_TEMP');
        }

        $post = [
            'download' => '',
            'restore' => 'yes',
            'nopackages' => '',
            'restorearea' => $area,
            'decrypt' => $passphrase !== '' ? 'yes' : '',
            'decrypt_password' => $passphrase,
        ];

        try {
            # pfSense ends the request here when the interfaces in the file do not match this hardware.
            ob_start();
            $result = execPost($post, ['conffile' => ['tmp_name' => $upload]], false);
            ob_end_clean();
        } finally {
            unlink_if_exists($upload);
        }

        if (!empty($result['input_errors'])) {
            throw new ValidationError(
                message: implode(' ', $result['input_errors']),
                response_id: 'PFOPENUI_RESTORE_REFUSED',
            );
        }

        if ($area === '' and is_subsystem_dirty('restore')) {
            (new SystemRebootDispatcher(async: true))->spawn_process();
            $this->rebooting->value = true;
        }
    }
}
