<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/ntp/time_servers. The time servers of Services > NTP. Administrators only.
 */
class PfOpenUINTPServersEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/ntp/time_servers';
        $this->model_name = 'PfOpenUINTPServers';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
