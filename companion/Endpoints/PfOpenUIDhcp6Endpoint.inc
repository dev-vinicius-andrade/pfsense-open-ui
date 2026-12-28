<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET /api/v2/openui/dhcp6. For administrators only. */
class PfOpenUIDhcp6Endpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/dhcp6';
        $this->model_name = 'PfOpenUIDhcp6';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the DHCPv6 server, relay and router advertisement settings.';

        parent::__construct();
    }
}
