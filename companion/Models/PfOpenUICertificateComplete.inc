<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ConflictError;
use RESTAPI\Responses\NotFoundError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: completes a certificate signing request with the certificate an outside authority made, like the
 * Update button of System > Certificates. The REST API can only PATCH `crt`, which does not link the issuer.
 */
class PfOpenUICertificateComplete extends Model {
    public StringField $certref;
    public StringField $crt;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->certref = new StringField(required: true, help_text: 'The reference ID of the signing request.');
        $this->crt = new StringField(required: true, maximum_length: 65536, help_text: 'The signed certificate (PEM).');

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        require_once 'certs.inc';

        $found = lookup_cert($this->certref->value);
        $cert = $found['item'] ?? null;
        if (!$cert) {
            throw new NotFoundError(message: 'No such certificate.', response_id: 'PFOPENUI_CSR_NOT_FOUND');
        }
        if (empty($cert['csr']) or !empty($cert['crt'])) {
            throw new ConflictError(
                message: 'This certificate is not waiting for a signature.',
                response_id: 'PFOPENUI_CSR_NOT_PENDING',
            );
        }

        $crt = trim(str_replace("\r\n", "\n", $this->crt->value)) . "\n";
        # Only PEM text reaches OpenSSL: it would read a `file://` path otherwise.
        if (!str_starts_with($crt, '-----BEGIN CERTIFICATE-----') or !openssl_x509_read($crt)) {
            throw new ValidationError(
                message: 'Field `crt` is not a PEM certificate.',
                response_id: 'PFOPENUI_CSR_BAD_CERTIFICATE',
            );
        }
        $wanted = cert_get_publickey(base64_decode($cert['csr']), false, 'csr');
        if (strcmp((string) $wanted, (string) cert_get_publickey($crt, false))) {
            throw new ValidationError(
                message: 'The certificate public key does not match the signing request public key.',
                response_id: 'PFOPENUI_CSR_KEY_MISMATCH',
            );
        }

        csr_complete($cert, $crt);
        config_set_path("cert/{$found['idx']}", $cert);
        pfoui_checked_write(fn () => $this->write_config('Completed a certificate signing request via API'));
    }
}
