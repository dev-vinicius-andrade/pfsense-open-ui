<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/certificate/revocation_list, replaces the data of an imported revocation list.
 */
class PfOpenUIRevocationListTextEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/certificate/revocation_list';
        $this->model_name = 'PfOpenUIRevocationListText';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
