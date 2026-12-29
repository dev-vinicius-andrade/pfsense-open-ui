<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/** pfsense-open-ui: GET, PATCH /api/v2/openui/interfaces/gifs. Interfaces > GIFs. Administrators only. */
class PfOpenUIGIFEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/interfaces/gifs';
        $this->model_name = 'PfOpenUIGIF';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;

        parent::__construct();
    }
}
