<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: /api/v2/openui/status/ipsec_tables. */
class PfOpenUIIpsecTablesEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/ipsec_tables';
        $this->model_name = 'PfOpenUIIpsecTables';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
