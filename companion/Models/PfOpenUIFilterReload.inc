<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > Filter Reload. */
class PfOpenUIFilterReload extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    protected function state(): array {
        global $g;
        $file = "{$g['varrun_path']}/filter_reload_status";
        return ['status' => is_readable($file) ? trim((string) file_get_contents($file)) : ''];
    }

    protected function save(array $input): void {
        $action = $input['action'] ?? '';
        if ($action !== 'reload' && $action !== 'sync') {
            $this->reject('Unknown action.');
        }
        send_event($action === 'reload' ? 'filter reload' : 'filter sync');
    }
}
