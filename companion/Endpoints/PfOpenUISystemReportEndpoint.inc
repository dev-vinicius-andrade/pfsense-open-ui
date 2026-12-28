<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/diagnostics/report. It runs programs on the firewall and shows its traffic, so
 * only administrators get it.
 */
class PfOpenUISystemReportEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/diagnostics/report';
        $this->model_name = 'PfOpenUISystemReport';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Reads sockets, the state summary, system activity or S.M.A.R.T. status.';

        parent::__construct();
    }
}
