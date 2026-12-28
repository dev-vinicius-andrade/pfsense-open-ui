<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;

/**
 * pfsense-open-ui: downloads the configuration, built by the same function as Diagnostics > Backup & Restore.
 */
class PfOpenUIConfigBackup extends Model {
    public StringField $area;
    public StringField $passphrase;
    public BooleanField $skip_packages;
    public BooleanField $skip_rrd;
    public BooleanField $ssh_keys;
    public BooleanField $extra_data;
    public StringField $filename;
    public StringField $content;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->area = new StringField(default: '', allow_empty: true, help_text: 'One section, or empty for all.');
        $this->passphrase = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            help_text: 'Encrypts the file when not empty.',
        );
        $this->skip_packages = new BooleanField(default: false);
        $this->skip_rrd = new BooleanField(default: true, help_text: 'Leave out the graph data.');
        $this->ssh_keys = new BooleanField(default: true);
        $this->extra_data = new BooleanField(default: false, help_text: 'Include DHCP leases and the like.');
        $this->filename = new StringField(default: null, allow_null: true, read_only: true);
        $this->content = new StringField(
            default: null,
            allow_null: true,
            read_only: true,
            maximum_length: 268435456,
            help_text: 'The file, base64 encoded.',
        );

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
            throw new ServerError(message: 'Unknown backup area.', response_id: 'PFOPENUI_BACKUP_BAD_AREA');
        }

        $passphrase = $this->passphrase->value;
        $post = [
            'download' => 'yes',
            'restore' => '',
            'backuparea' => $area,
            'nopackages' => $this->skip_packages->value ? 'yes' : '',
            'donotbackuprrd' => $this->skip_rrd->value ? 'yes' : '',
            'backupssh' => $this->ssh_keys->value ? 'yes' : '',
            'backupdata' => $this->extra_data->value ? 'yes' : '',
            'encrypt' => $passphrase !== '' ? 'yes' : '',
            'encrypt_password' => $passphrase,
            'encrypt_password_confirm' => $passphrase,
        ];

        ob_start();
        $result = execPost($post, [], false);
        ob_end_clean();

        $file = is_string($result) ? json_decode($result, true) : null;
        if (!$file or !$file['contents']) {
            throw new ServerError(
                message: 'The configuration could not be read.',
                response_id: 'PFOPENUI_BACKUP_FAILED',
            );
        }

        $this->filename->value = $file['name'];
        $this->content->value = $file['contents'];
    }
}
