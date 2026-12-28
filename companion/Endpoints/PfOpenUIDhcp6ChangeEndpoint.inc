<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: POST /api/v2/openui/dhcp6/change. For administrators only. */
class PfOpenUIDhcp6ChangeEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/dhcp6/change';
        $this->model_name = 'PfOpenUIDhcp6Change';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Changes the DHCPv6 server, relay, router advertisement or leases.';

        parent::__construct();
    }
}
