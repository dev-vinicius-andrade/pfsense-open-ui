<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET /api/v2/openui/firewall/nat/npt/rules, the rules of Firewall > NAT > NPt.
 */
class PfOpenUINPtRulesEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/firewall/nat/npt/rules';
        $this->model_name = 'PfOpenUINPtRule';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;
        $this->many = true;

        parent::__construct();
    }
}
