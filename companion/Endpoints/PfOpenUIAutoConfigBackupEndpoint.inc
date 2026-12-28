<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/auto_config_backup. Backups hold every secret of the firewall. Only administrators get it.
 */
class PfOpenUIAutoConfigBackupEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/auto_config_backup';
        $this->model_name = 'PfOpenUIAutoConfigBackup';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Lists, views, restores, deletes and creates Auto Config Backup entries.';

        parent::__construct();
    }
}
