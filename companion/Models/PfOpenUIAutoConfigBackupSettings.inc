<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Services > Auto Config Backup > Settings, saved with the same function as that page. The device key
 * is not part of it: the action endpoint returns it on request.
 */
class PfOpenUIAutoConfigBackupSettings extends Model {
    private const SCHEDULE = ['minute', 'hour', 'day', 'month', 'dow'];

    public BooleanField $enable;
    public StringField $frequency;
    public StringField $minute;
    public StringField $hour;
    public StringField $day;
    public StringField $month;
    public StringField $dow;
    public StringField $hint;
    public StringField $numman;
    public BooleanField $newest_first;
    public StringField $encryption_password;
    public BooleanField $has_password;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->enable = new BooleanField(default: false, indicates_true: 'yes', indicates_false: '');
        $this->frequency = new StringField(default: 'every', choices: ['every', 'cron']);
        foreach (self::SCHEDULE as $name) {
            $this->$name = new StringField(default: '', allow_empty: true, help_text: 'Cron field.');
        }
        $this->hint = new StringField(default: '', allow_empty: true, maximum_length: 255);
        $this->numman = new StringField(default: '', allow_empty: true, help_text: 'Manual backups kept, 0 to 50.');
        $this->newest_first = new BooleanField(default: false, indicates_true: 'yes', indicates_false: '');
        $this->encryption_password = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            help_text: 'At least 8 characters; empty keeps the stored one.',
        );
        $this->has_password = new BooleanField(default: false, read_only: true, indicates_true: 'yes', indicates_false: '');

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        $acb = config_get_path('system/acb', []);
        $text = fn(string $name, string $default) => (string) ($acb[$name] ?? $default);
        return [
            'enable' => ($acb['enable'] ?? '') === 'yes' ? 'yes' : '',
            'frequency' => ($acb['frequency'] ?? '') === 'cron' ? 'cron' : 'every',
            'minute' => $text('minute', ''),
            'hour' => $text('hour', '0'),
            'day' => $text('day', '*'),
            'month' => $text('month', '*'),
            'dow' => $text('dow', '*'),
            'hint' => $text('hint', ''),
            'numman' => $text('numman', ''),
            'newest_first' => ($acb['reverse'] ?? '') === 'yes' ? 'yes' : '',
            'has_password' => !empty($acb['encryption_password']) ? 'yes' : '',
        ];
    }

    private function refuse(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_ACB_INVALID_SETTING');
    }

    public function _update(): void {
        require_once 'acb.inc';
        require_once 'services.inc';

        $password = $this->encryption_password->value;
        if ($password !== '' and strlen($password) < 8) {
            $this->refuse('Encryption Password must contain at least 8 characters.');
        }
        if ($password === '' and !config_get_path('system/acb/encryption_password')) {
            $this->refuse('Encryption password is required.');
        }
        # These become a crontab line.
        foreach (self::SCHEDULE as $name) {
            if ($this->$name->value !== '' and !preg_match('/^[0-9*\/,-]+\z/', $this->$name->value)) {
                $this->refuse('Schedule values may only contain the following characters: 0-9 - , / *');
            }
        }
        $numman = $this->numman->value;
        if ($numman !== '' and (!preg_match('/^[0-9]{1,2}\z/', $numman) or (int) $numman > 50)) {
            $this->refuse('Manual Backup Limit must be blank or an integer from 0 to 50.');
        }

        setup_ACB(
            $this->enable->value ? 'yes' : '',
            $this->hint->value,
            $this->frequency->value,
            $this->minute->value,
            $this->hour->value,
            $this->month->value,
            $this->day->value,
            $this->dow->value,
            $numman,
            $this->newest_first->value ? 'yes' : '',
            $password,
        );
        $this->has_password->value = true;
    }
}
