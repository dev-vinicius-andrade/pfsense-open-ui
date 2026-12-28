<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET/PATCH /api/v2/openui/interface/options. The interface settings the REST API cannot write, or
 * drops whenever it saves an interface: DHCP and DHCPv6 client options, speed and duplex, the tracked prefix ID.
 */
class PfOpenUIInterfaceOptionsEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/interface/options';
        $this->model_name = 'PfOpenUIInterfaceOptions';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the extra settings of every assigned interface.';
        $this->patch_help_text = 'Saves an interface together with its extra settings.';

        parent::__construct();
    }
}
