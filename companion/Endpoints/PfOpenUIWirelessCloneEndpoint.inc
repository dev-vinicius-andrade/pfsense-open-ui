<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET, PATCH /api/v2/openui/interfaces/wireless_clones. Interfaces > Wireless. Administrators only. */
class PfOpenUIWirelessCloneEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/interfaces/wireless_clones';
        $this->model_name = 'PfOpenUIWirelessClone';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
