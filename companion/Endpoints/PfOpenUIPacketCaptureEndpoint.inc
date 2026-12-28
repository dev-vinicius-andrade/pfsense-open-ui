<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: POST /api/v2/openui/diagnostics/packet_capture. It runs programs on the firewall and shows its traffic, so
 * only administrators get it.
 */
class PfOpenUIPacketCaptureEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/diagnostics/packet_capture';
        $this->model_name = 'PfOpenUIPacketCapture';
        $this->request_method_options = ['POST'];
        $this->requires_page_all_privilege = true;
        $this->post_help_text = 'Controls the packet capture.';

        parent::__construct();
    }
}
