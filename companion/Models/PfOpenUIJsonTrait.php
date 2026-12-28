<?php

namespace RESTAPI\Models;

use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: the shape shared by our settings and status models. GET answers `data` (JSON of `state()`), PATCH
 * takes `input` (JSON handed to `save()`). `input` is write only, so secrets sent in it are never answered back.
 */
trait PfOpenUIJsonTrait {
    public StringField $data;
    public StringField $input;

    protected function setup_json_fields(): void {
        $this->internal_callable = 'get_internal';
        $this->many = false;
        $this->data = new StringField(default: '', allow_empty: true, read_only: true, maximum_length: 4194304);
        $this->input = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            maximum_length: 65536,
        );
    }

    public function get_internal(): array {
        return ['data' => json_encode($this->state(), JSON_INVALID_UTF8_SUBSTITUTE)];
    }

    public function _update() {
        $input = json_decode((string) $this->input->value, true);
        if (!is_array($input)) {
            $this->reject('The request has no input object.');
        }
        $this->save($input);
        $this->data->value = json_encode($this->state(), JSON_INVALID_UTF8_SUBSTITUTE);
    }

    /** Status-only models keep this. */
    protected function save(array $input): void {
        $this->reject('This can only be read.');
    }

    protected function reject(string $message): void {
        throw new ValidationError(message: $message, response_id: 'PFOPENUI_INVALID_INPUT');
    }

    /** A text value of the input, without control characters. */
    protected function text(array $input, string $key, int $maximum = 256): string {
        $value = $input[$key] ?? '';
        if (!is_scalar($value)) {
            $this->reject("Invalid value for {$key}.");
        }
        $value = trim((string) $value);
        if (strlen($value) > $maximum || preg_match('/[\x00-\x1f\x7f]/', $value)) {
            $this->reject("Invalid value for {$key}.");
        }
        return $value;
    }

    /** A whole number within bounds, or '' when not given. */
    protected function number(array $input, string $key, int $minimum, int $maximum): string {
        $value = $this->text($input, $key, 20);
        if ($value !== '' && (!ctype_digit($value) || (int) $value < $minimum || (int) $value > $maximum)) {
            $this->reject("{$key} must be a whole number from {$minimum} to {$maximum}.");
        }
        return $value;
    }

    protected function choice(array $input, string $key, array $choices): string {
        $value = $this->text($input, $key);
        if (!in_array($value, $choices, true)) {
            $this->reject("Invalid value for {$key}.");
        }
        return $value;
    }

    /** Stores a value, or removes the setting when it is empty. */
    protected function set_or_delete(string $path, mixed $value): void {
        if ($value === '' || $value === false || $value === null) {
            config_del_path($path);
        } else {
            config_set_path($path, $value);
        }
    }

    protected function section(string $path): array {
        $value = config_get_path($path, []);
        return is_array($value) ? $value : [];
    }
}
