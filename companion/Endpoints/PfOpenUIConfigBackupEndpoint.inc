<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/config/backup. The configuration holds every secret of the firewall, so only
 * administrators get it.
 */
class PfOpenUIConfigBackupEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/config/backup';
        $this->model_name = 'PfOpenUIConfigBackup';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Downloads a backup of the configuration.';

        parent::__construct();
    }
}
