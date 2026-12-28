<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: default gateways, dynamic ones included, which the REST API refuses. */
class PfOpenUIDefaultGatewayEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/routing/default_gateway';
        $this->model_name = 'PfOpenUIDefaultGateway';
        $this->request_method_options = ['GET', 'POST'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
