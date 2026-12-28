<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/certificate/complete, adds the signed certificate to a pending signing request.
 */
class PfOpenUICertificateCompleteEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/certificate/complete';
        $this->model_name = 'PfOpenUICertificateComplete';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
