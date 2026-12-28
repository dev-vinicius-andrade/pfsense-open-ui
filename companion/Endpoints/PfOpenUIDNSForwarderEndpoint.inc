<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET/PATCH /api/v2/openui/dns_forwarder, the settings of Services > DNS Forwarder. Custom options
 * go into the dnsmasq command line, so only administrators get it. Changes are applied with the API's own
 * /services/dns_forwarder/apply.
 */
class PfOpenUIDNSForwarderEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/dns_forwarder';
        $this->model_name = 'PfOpenUIDNSForwarder';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the DNS Forwarder settings.';
        $this->patch_help_text = 'Changes the DNS Forwarder settings.';

        parent::__construct();
    }
}
