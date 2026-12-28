<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/ntp/gps. Services > NTP > Serial GPS. Administrators only.
 */
class PfOpenUINTPGPSEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/ntp/gps';
        $this->model_name = 'PfOpenUINTPGPS';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
