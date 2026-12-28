<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET /api/v2/openui/status/queues, the numbers of Status > Queues.
 */
class PfOpenUIQueueStatusEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/status/queues';
        $this->model_name = 'PfOpenUIQueueStatus';
        $this->request_method_options = ['GET'];
        $this->requires_page_all_privilege = true;
        $this->many = true;

        parent::__construct();
    }
}
