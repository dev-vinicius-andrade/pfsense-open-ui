<?php

namespace RESTAPI\Endpoints;

require_once 'RESTAPI/autoloader.inc';

use RESTAPI\Core\Endpoint;

/**
 * pfsense-open-ui: GET/PATCH /api/v2/openui/system/user_settings, System > User Manager > Settings.
 */
class PfOpenUIUserSettingsEndpoint extends Endpoint {
    public function __construct() {
        $this->url = '/api/v2/openui/system/user_settings';
        $this->model_name = 'PfOpenUIUserSettings';
        $this->request_method_options = ['GET', 'PATCH'];
        $this->requires_page_all_privilege = true;
        $this->get_help_text = 'Reads the user manager settings.';
        $this->patch_help_text = 'Changes the user manager settings or tests an LDAP server.';

        parent::__construct();
    }
}
