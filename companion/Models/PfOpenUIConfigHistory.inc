<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the parts of Diagnostics > Configuration History the REST API lacks (it lists and deletes
 * revisions): view, compare, download, revert and the number of revisions to keep. What is shown on screen has the
 * secrets replaced; only `download` returns a revision as it is, like the backup endpoint.
 */
class PfOpenUIConfigHistory extends Model {
    private const ACTIONS = ['info', 'view', 'diff', 'download', 'revert', 'set_count'];

    public StringField $action;
    public StringField $time;
    public StringField $newtime;
    public StringField $count;
    public StringField $result;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->action = new StringField(required: true, choices: self::ACTIONS);
        $this->time = new StringField(default: '', allow_empty: true, help_text: 'The (older) revision.');
        $this->newtime = new StringField(default: '', allow_empty: true, help_text: 'The newer revision or `current`.');
        $this->count = new StringField(default: '', allow_empty: true, help_text: 'Revisions to keep, empty: default.');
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

    /**
     * Replaces the values of elements that hold secrets. Equal values get the same number (share `$seen` between two
     * files), so a comparison still shows that a secret changed.
     */
    public static function redact(string $xml, array &$seen = []): string {
        $secret = 'passw|passphrase|pass$|secret|psk|pre[-_]?shared|shared_?key|private_?key|^prv$|hash|token|' .
            'api_?key|^api$|user_?key|account_?key|radiuskey|keydata|^xmldata$|device_key|community|bindpw|^tls$|^key$|' .
            'authkey|pwd';
        return preg_replace_callback(
            '/<([A-Za-z0-9_.-]+)>(<!\[CDATA\[.*?\]\]>|[^<]*)<\/\1>/s',
            function (array $m) use (&$seen, $secret): string {
                # PPPoE server users are stored as `name:base64 password:address` in `username`.
                $packed = $m[1] === 'username' && str_contains($m[2], ':');
                if (trim($m[2]) === '' or (!$packed and !preg_match("/{$secret}/i", $m[1]))) {
                    return $m[0];
                }
                $seen[$m[2]] ??= count($seen) + 1;
                return "<{$m[1]}>[hidden {$seen[$m[2]]}]</{$m[1]}>";
            },
            $xml,
        ) ?? '';
    }

    /** The file of a revision. Only digits reach the path. */
    private function revision_path(string $time): string {
        $path = g_get('cf_conf_path') . "/backup/config-{$time}.xml";
        if (!preg_match('/^[0-9]{1,20}\z/', $time) or !is_file($path)) {
            throw new ValidationError(message: 'Unknown revision.', response_id: 'PFOPENUI_HISTORY_UNKNOWN_REVISION');
        }
        return $path;
    }

    private function compare(string $old, string $new): string {
        $seen = [];
        $files = [];
        try {
            foreach ([$old, $new] as $path) {
                $copy = tempnam('/tmp', 'pfoui-diff-');
                if (!$copy or file_put_contents($copy, self::redact(file_get_contents($path), $seen)) === false) {
                    throw new ServerError(message: 'The comparison failed.', response_id: 'PFOPENUI_HISTORY_NO_TEMP');
                }
                $files[] = $copy;
            }
            $lines = [];
            exec('/usr/bin/diff -u ' . escapeshellarg($files[0]) . ' ' . escapeshellarg($files[1]), $lines);
        } finally {
            array_map('unlink_if_exists', $files);
        }
        # The first two lines name the temporary files.
        return implode("\n", array_slice($lines, 2));
    }

    public function _create(): void {
        $time = $this->time->value;
        $result = [];

        switch ($this->action->value) {
            case 'info':
                # Like the page: drops deleted revisions from the list and keeps no more than the configured number.
                cleanup_backupcache(false);
                $result = [
                    'count' => (string) config_get_path('system/backupcount', ''),
                    'default_count' => (int) g_get('default_config_backup_count'),
                    'current' => (int) config_get_path('revision/time', 0),
                    'used' => trim((string) exec("/usr/bin/du -sh /conf/backup | /usr/bin/awk '{print $1;}'")),
                ];
                break;
            case 'view':
                $result = ['content' => self::redact(file_get_contents($this->revision_path($time)))];
                break;
            case 'diff':
                $new = $this->newtime->value === 'current'
                    ? g_get('cf_conf_path') . '/config.xml'
                    : $this->revision_path($this->newtime->value);
                $result = ['diff' => $this->compare($this->revision_path($time), $new)];
                break;
            case 'download':
                $result = [
                    'filename' => 'config-' . config_get_path('system/hostname') . '.' .
                        config_get_path('system/domain') . "-{$time}.xml",
                    'content' => base64_encode(file_get_contents($this->revision_path($time))),
                ];
                break;
            case 'revert':
                $path = $this->revision_path($time);
                $cache = unserialize_data(file_get_contents(g_get('cf_conf_path') . '/backup/backup.cache'), []);
                ob_start();
                $reverted = config_restore($path, (string) ($cache[$time]['description'] ?? $time));
                ob_end_clean();
                if (!$reverted) {
                    throw new ServerError(
                        message: 'Unable to revert to the selected configuration.',
                        response_id: 'PFOPENUI_HISTORY_REVERT_FAILED',
                    );
                }
                $result = ['reverted' => true];
                break;
            case 'set_count':
                $count = $this->count->value;
                if ($count !== '' and !preg_match('/^[0-9]{1,6}\z/', $count)) {
                    throw new ValidationError(
                        message: 'Invalid Backup Count specified.',
                        response_id: 'PFOPENUI_HISTORY_BAD_COUNT',
                    );
                }
                if ($count === '') {
                    config_del_path('system/backupcount');
                } else {
                    config_set_path('system/backupcount', $count);
                }
                pfoui_write_config(sprintf('Changed backup revision count to %s', $count === '' ? 'platform default' : $count));
                $result = ['count' => $count];
                break;
        }

        $this->result->value = json_encode($result, JSON_INVALID_UTF8_SUBSTITUTE);
    }
}
