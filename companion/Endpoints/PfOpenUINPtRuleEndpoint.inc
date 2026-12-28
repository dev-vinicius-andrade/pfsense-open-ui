<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: /api/v2/openui/firewall/nat/npt/rule, one rule of Firewall > NAT > NPt.
 */
class PfOpenUINPtRuleEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/firewall/nat/npt/rule';
        $this->model_name = 'PfOpenUINPtRule';
        $this->request_method_options = ['GET', 'POST', 'PATCH', 'DELETE'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
