<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET/PATCH /api/v2/openui/system/general, what System > General Setup has and the REST API does
 * not: hostname and gateway per DNS server, time servers, language and the look of the stock web interface.
 */
class PfOpenUISystemGeneralEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/system/general';
        $this->model_name = 'PfOpenUISystemGeneral';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the General Setup settings.';
        $this->patch_help_text = 'Changes General Setup settings.';

        parent::__construct();
    }
}
