<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/upnp. Services > UPnP IGD & PCP. Administrators only.
 */
class PfOpenUIUPnPEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/upnp';
        $this->model_name = 'PfOpenUIUPnP';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
