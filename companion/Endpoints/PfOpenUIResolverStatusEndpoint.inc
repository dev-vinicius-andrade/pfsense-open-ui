<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: /api/v2/openui/status/dns_resolver. */
class PfOpenUIResolverStatusEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/dns_resolver';
        $this->model_name = 'PfOpenUIResolverStatus';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
