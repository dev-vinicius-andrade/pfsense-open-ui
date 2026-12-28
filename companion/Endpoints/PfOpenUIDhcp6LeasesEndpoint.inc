<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET /api/v2/openui/dhcp6/leases. For administrators only. */
class PfOpenUIDhcp6LeasesEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/dhcp6/leases';
        $this->model_name = 'PfOpenUIDhcp6Leases';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the DHCPv6 leases.';

        parent::__construct();
    }
}
