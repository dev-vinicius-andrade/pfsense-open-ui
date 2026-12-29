<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET, PATCH /api/v2/openui/interfaces/wireless. Wireless settings of assigned interfaces. Administrators only. */
class PfOpenUIWirelessEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/interfaces/wireless';
        $this->model_name = 'PfOpenUIWireless';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
