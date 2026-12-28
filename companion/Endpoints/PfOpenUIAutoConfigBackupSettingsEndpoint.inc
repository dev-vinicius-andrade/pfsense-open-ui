<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET PATCH /api/v2/openui/auto_config_backup/settings. The settings hold the encryption password. Only administrators get it.
 */
class PfOpenUIAutoConfigBackupSettingsEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/auto_config_backup/settings';
        $this->model_name = 'PfOpenUIAutoConfigBackupSettings';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the Auto Config Backup settings.';
        $this->patch_help_text = 'Saves the Auto Config Backup settings.';

        parent::__construct();
    }
}
