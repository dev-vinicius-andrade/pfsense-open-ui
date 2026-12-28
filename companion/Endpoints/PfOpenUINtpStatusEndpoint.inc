<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: /api/v2/openui/status/ntp. */
class PfOpenUINtpStatusEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/ntp';
        $this->model_name = 'PfOpenUINtpStatus';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
