<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/config_history. Revisions hold every secret of the firewall. Only administrators get it.
 */
class PfOpenUIConfigHistoryEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/config_history';
        $this->model_name = 'PfOpenUIConfigHistory';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Views, compares, downloads and reverts to configuration revisions.';

        parent::__construct();
    }
}
