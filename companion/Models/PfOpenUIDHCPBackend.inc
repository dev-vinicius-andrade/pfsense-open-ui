<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

/** pfsense-open-ui: the DHCP server backend of System > Advanced > Networking. Read only. */
class PfOpenUIDHCPBackend extends Model {
    public StringField $dhcpbackend;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->dhcpbackend = new StringField(default: 'isc', read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        require_once 'pfsense-utils.inc';
        return ['dhcpbackend' => dhcp_get_backend()];
    }
}
