<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET, PATCH /api/v2/openui/interfaces/ppps. Interfaces > PPPs. Administrators only. */
class PfOpenUIPPPsEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/interfaces/ppps';
        $this->model_name = 'PfOpenUIPPPs';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
