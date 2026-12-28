<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/igmpproxy. Services > IGMP Proxy. Administrators only.
 */
class PfOpenUIIGMPProxyEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/igmpproxy';
        $this->model_name = 'PfOpenUIIGMPProxy';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
