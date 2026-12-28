<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: saves a gateway group with virtual IPs, which the REST API stores wrongly. */
class PfOpenUIGatewayGroupEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/routing/gateway_group';
        $this->model_name = 'PfOpenUIGatewayGroup';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
