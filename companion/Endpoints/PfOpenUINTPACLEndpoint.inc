<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET, PATCH /api/v2/openui/services/ntp/acls. Services > NTP > ACLs. Administrators only.
 */
class PfOpenUINTPACLEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/ntp/acls';
        $this->model_name = 'PfOpenUINTPACL';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
