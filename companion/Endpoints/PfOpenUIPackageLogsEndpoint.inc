<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: /api/v2/openui/status/package_logs. */
class PfOpenUIPackageLogsEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/package_logs';
        $this->model_name = 'PfOpenUIPackageLogs';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
