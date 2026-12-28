<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/config/restore. The configuration holds every secret of the firewall, so only
 * administrators get it.
 */
class PfOpenUIConfigRestoreEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/config/restore';
        $this->model_name = 'PfOpenUIConfigRestore';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Restores the configuration.';

        parent::__construct();
    }
}
