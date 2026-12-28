<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET and POST /api/v2/openui/services/dynamic_dns. Dynamic DNS, RFC 2136 and check IP clients.
 * Updates reach outside the firewall with stored credentials, so only administrators get it.
 */
class PfOpenUIDynamicDnsEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/services/dynamic_dns';
        $this->model_name = 'PfOpenUIDynamicDns';
        $this->request_method_options = ['GET', 'POST'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the Dynamic DNS, RFC 2136 and check IP clients with their status.';
        $this->post_help_text = 'Saves, deletes, enables, disables or updates one client.';

        parent::__construct();
    }
}
