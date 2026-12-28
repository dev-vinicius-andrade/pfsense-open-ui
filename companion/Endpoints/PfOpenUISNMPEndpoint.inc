<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/snmp. Services > SNMP. Administrators only.
 */
class PfOpenUISNMPEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/snmp';
        $this->model_name = 'PfOpenUISNMP';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
