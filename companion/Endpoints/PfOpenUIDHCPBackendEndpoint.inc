<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: the DHCP server backend in use; the REST API can only change it. */
class PfOpenUIDHCPBackendEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/dhcp/backend';
        $this->model_name = 'PfOpenUIDHCPBackend';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
