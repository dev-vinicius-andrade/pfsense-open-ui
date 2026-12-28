<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/system/advanced. These settings decide who can reach the firewall and what it
 * filters, so only administrators get it.
 */
class PfOpenUIAdvancedEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/system/advanced';
        $this->model_name = 'PfOpenUIAdvanced';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Reads or saves one of the System > Advanced pages.';

        parent::__construct();
    }
}
