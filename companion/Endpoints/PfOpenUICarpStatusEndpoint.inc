<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: /api/v2/openui/status/carp. */
class PfOpenUICarpStatusEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/carp';
        $this->model_name = 'PfOpenUICarpStatus';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
