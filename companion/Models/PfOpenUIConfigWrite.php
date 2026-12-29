<?php

namespace RESTAPI\Models;

use RESTAPI\Responses\ServerError;

/**
 * pfsense-open-ui: every config write of ours goes through here, so a write that did not happen is never answered as
 * saved. pfSense does not report all of them: when the written config.xml does not parse, it restores the previous file
 * and write_config() still returns success.
 */

if (!function_exists(__NAMESPACE__ . '\\pfoui_checked_write')) {
    function pfoui_config_failed(string $reason): void {
        throw new ServerError(message: "Nothing was saved: {$reason}", response_id: 'PFOPENUI_CONFIG_WRITE_FAILED');
    }

    /** Runs $write, which must call pfSense's write_config(), and returns what it returned. */
    function pfoui_checked_write(callable $write): mixed {
        // Refuse before anything is written, so the stored config is never replaced by one that cannot be read.
        $errors = libxml_use_internal_errors(true);
        $readable = simplexml_load_string(dump_xml_config(config_get_path(''), g_get('xml_rootobj'))) !== false;
        libxml_clear_errors();
        libxml_use_internal_errors($errors);
        if (!$readable) {
            pfoui_config_failed('the configuration would not be valid XML.');
        }

        $started = time();
        $result = $write();

        clearstatcache();
        $saved = @simplexml_load_file(g_get('cf_conf_path') . '/config.xml');
        if ($result === false || $result === -1 || !$saved || (int) $saved->revision->time < $started) {
            pfoui_config_failed('pfSense could not write the configuration.');
        }
        return $result;
    }

    function pfoui_write_config(string $description): mixed {
        return pfoui_checked_write(fn () => write_config($description));
    }
}
