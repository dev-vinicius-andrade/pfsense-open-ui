<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Diagnostics > Factory Defaults. The reset removes the additional packages, the REST API among them,
 * so it runs in a process of its own that starts after the request was answered.
 */
class PfOpenUIFactoryReset extends Model {
    public const CONFIRMATION = 'RESET TO FACTORY DEFAULTS';

    public StringField $confirm;
    public BooleanField $confirmed;
    public BooleanField $rebooting;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->confirm = new StringField(
            required: true,
            write_only: true,
            help_text: 'Must be exactly "' . self::CONFIRMATION . '".',
        );
        $this->confirmed = new BooleanField(
            required: true,
            indicates_true: true,
            indicates_false: false,
            write_only: true,
            help_text: 'Must be true.',
        );
        $this->rebooting = new BooleanField(default: false, read_only: true);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        if ($this->confirm->value !== self::CONFIRMATION or $this->confirmed->value !== true) {
            throw new ValidationError(
                message: 'The confirmation text does not match.',
                response_id: 'PFOPENUI_FACTORY_RESET_NOT_CONFIRMED',
            );
        }

        # The same calls as the console's factory reset (/etc/rc.initial.defaults). No input reaches this script.
        $script = <<<'PHP'
<?php
unlink(__FILE__);
sleep(5);
require_once("util.inc");
require_once("config.lib.inc");
require_once("functions.inc");
require_once("pkg-utils.inc");
reset_factory_defaults();
system_reboot_sync();
PHP;

        $path = tempnam('/tmp', 'pfoui-reset-');
        if (!$path or file_put_contents($path, $script) === false) {
            throw new ServerError(message: 'The reset could not be started.', response_id: 'PFOPENUI_FACTORY_RESET_FAILED');
        }
        mwexec_bg('/usr/bin/nohup /usr/local/bin/php -f ' . escapeshellarg($path));
        $this->rebooting->value = true;
    }
}
