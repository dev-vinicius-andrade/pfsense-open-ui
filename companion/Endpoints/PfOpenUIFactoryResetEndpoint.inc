<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/factory_reset. Erases the configuration. Only administrators get it.
 */
class PfOpenUIFactoryResetEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/factory_reset';
        $this->model_name = 'PfOpenUIFactoryReset';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Resets the firewall to factory defaults and reboots it.';

        parent::__construct();
    }
}
