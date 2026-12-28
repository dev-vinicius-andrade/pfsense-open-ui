<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/pppoe. Services > PPPoE Server. Administrators only.
 */
class PfOpenUIPPPoEServerEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/pppoe';
        $this->model_name = 'PfOpenUIPPPoEServer';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
