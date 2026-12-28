<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: /api/v2/openui/status/filter_reload. */
class PfOpenUIFilterReloadEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/filter_reload';
        $this->model_name = 'PfOpenUIFilterReload';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
