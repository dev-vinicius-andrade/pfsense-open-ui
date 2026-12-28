<?php

namespace RESTAPI\Models;

# Loaded here: PHP needs a nested trait when this file is compiled.
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

/**
 * pfsense-open-ui: shared by the interface type models (PPPs, QinQs, GIFs, wireless). PATCH input is
 * `{action: save|delete, key, item}`; an empty key creates.
 */
trait PfOpenUIIfTypesTrait {
    use PfOpenUIJsonTrait;

    protected function save(array $input): void {
        $action = $this->choice($input, 'action', ['save', 'delete']);
        $key = $this->text($input, 'key', 64);
        $item = $input['item'] ?? [];
        if (!is_array($item)) {
            $this->reject('The request has no item.');
        }
        if ($action === 'delete') {
            $this->delete_item($key);
        } else {
            $this->save_item($key, $item);
        }
    }

    /** The position of the entry whose `$field` is `$key`. */
    protected function index_of(string $path, string $field, string $key): int|string {
        foreach (config_get_path($path, []) as $index => $entry) {
            if (strval($entry[$field] ?? '') === $key) {
                return $index;
            }
        }
        $this->reject('That entry no longer exists. Reload the page.');
    }

    /** The assigned interface that runs on the given device, or ''. */
    protected function assigned_to(string $device): string {
        foreach (get_configured_interface_list(true) as $if) {
            if (config_get_path("interfaces/{$if}/if") === $device) {
                return $if;
            }
        }
        return '';
    }

    /** A secret, as typed (not trimmed). '' means: keep what is stored. */
    protected function secret(array $input, string $key, int $maximum = 256): string {
        $value = $input[$key] ?? '';
        if (!is_string($value) || strlen($value) > $maximum || preg_match('/[\x00-\x1f\x7f]/', $value)) {
            $this->reject("Invalid value for {$key}.");
        }
        return $value;
    }

    /** `{value, label}` rows from a `value => label` array. */
    protected static function options(array $list): array {
        $rows = [];
        foreach ($list as $value => $label) {
            $rows[] = ['value' => strval($value), 'label' => strval($label)];
        }
        return $rows;
    }
}
