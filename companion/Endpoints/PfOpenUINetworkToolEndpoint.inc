<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/diagnostics/network. It runs programs on the firewall and shows its traffic, so
 * only administrators get it.
 */
class PfOpenUINetworkToolEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/diagnostics/network';
        $this->model_name = 'PfOpenUINetworkTool';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Runs a traceroute, DNS lookup or port test.';

        parent::__construct();
    }
}
