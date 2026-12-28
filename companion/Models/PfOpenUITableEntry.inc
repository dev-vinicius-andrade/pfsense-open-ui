<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Command;
use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\NotFoundError;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/** pfsense-open-ui: removes one entry of a pf table, like Diagnostics > Tables does. */
class PfOpenUITableEntry extends Model {
    public StringField $table;
    public StringField $address;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->table = new StringField(required: true, maximum_length: 64);
        $this->address = new StringField(required: true, maximum_length: 64);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        $table = $this->table->value;
        $address = $this->address->value;

        # Only a table pf has now, and only an address or a network.
        $tables = explode("\n", (new Command('/sbin/pfctl -sT'))->output);
        if (!in_array($table, array_map('trim', $tables), true)) {
            throw new NotFoundError(message: 'That table does not exist.', response_id: 'PFOPENUI_TABLE_NOT_FOUND');
        }
        if (!is_ipaddr($address) and !is_subnet($address)) {
            throw new ValidationError(
                message: 'The entry must be an IP address or a network.',
                response_id: 'PFOPENUI_TABLE_BAD_ENTRY',
            );
        }

        $command = new Command('/sbin/pfctl -t ' . escapeshellarg($table) . ' -T delete ' . escapeshellarg($address));
        if ($command->result_code !== 0) {
            throw new ServerError(message: 'The entry could not be removed.', response_id: 'PFOPENUI_TABLE_FAILED');
        }
    }
}
