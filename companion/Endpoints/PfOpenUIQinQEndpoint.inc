<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET, PATCH /api/v2/openui/interfaces/qinqs. Interfaces > QinQs. Administrators only. */
class PfOpenUIQinQEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/interfaces/qinqs';
        $this->model_name = 'PfOpenUIQinQ';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
