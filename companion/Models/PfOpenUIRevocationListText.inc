<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ConflictError;
use RESTAPI\Responses\NotFoundError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: replaces the data of an imported revocation list, like Edit CRL on System > Certificates >
 * Revocation. The REST API cannot change `text`.
 */
class PfOpenUIRevocationListText extends Model {
    public StringField $crlref;
    public StringField $text;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->crlref = new StringField(required: true, help_text: 'The reference ID of the revocation list.');
        $this->text = new StringField(required: true, maximum_length: 8388608, help_text: 'The list (PEM).');

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        require_once 'certs.inc';
        require_once 'openvpn.inc';
        require_once 'ipsec.inc';

        $found = lookup_crl($this->crlref->value);
        $crl = $found['item'] ?? null;
        if (!$crl) {
            throw new NotFoundError(message: 'No such revocation list.', response_id: 'PFOPENUI_CRL_NOT_FOUND');
        }
        if (is_crl_internal($crl)) {
            throw new ConflictError(
                message: 'The firewall writes this list itself.',
                response_id: 'PFOPENUI_CRL_NOT_IMPORTED',
            );
        }

        $text = trim(str_replace("\r\n", "\n", $this->text->value)) . "\n";
        if (!preg_match('/^-----BEGIN X509 CRL-----\n[A-Za-z0-9+\/=\n]+-----END X509 CRL-----\n$/', $text)) {
            throw new ValidationError(
                message: 'Field `text` is not a PEM revocation list.',
                response_id: 'PFOPENUI_CRL_BAD_TEXT',
            );
        }

        $crl['text'] = base64_encode($text);
        config_set_path("crl/{$found['idx']}", $crl);
        pfoui_checked_write(fn () => $this->write_config('Replaced an imported CRL via API'));
        openvpn_refresh_crls();
        ipsec_configure();
    }
}
