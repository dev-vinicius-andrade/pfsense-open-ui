<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: removes one entry of a pf table; the REST API can only flush a table. */
class PfOpenUITableEntryEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/diagnostics/table_entry';
        $this->model_name = 'PfOpenUITableEntry';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
