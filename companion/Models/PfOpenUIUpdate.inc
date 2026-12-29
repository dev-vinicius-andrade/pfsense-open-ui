<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: System > Update: versions, branch and update settings. Starting an upgrade is the REST API's job. */
class PfOpenUIUpdate extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    /** Filled by the "check" action only: the check contacts the update servers, so reading must not do it. */
    private ?array $check = null;

    private function repos(): array {
        require_once 'pkg-utils.inc';
        return pkg_list_repos();
    }

    protected function state(): array {
        $repos = $this->repos();
        $git = config_get_path('system/gitsync', []);
        $git = is_array($git) ? $git : [];
        return [
            'installed_version' => trim((string) @file_get_contents('/etc/version')),
            'branches' => array_values(array_map(
                fn ($r) => ['name' => trim($r['name']), 'description' => trim($r['descr'])],
                $repos,
            )),
            'branch' => $repos ? trim((string) pkg_get_repo_name(config_get_path('system/pkg_repo_conf_path'))) : '',
            'disable_check' => config_path_enabled('system/firmware', 'disablecheck'),
            'git' => file_exists('/usr/local/bin/git'),
            'gitsync' => [
                'synconupgrade' => config_path_enabled('system/gitsync', 'synconupgrade'),
                'repositoryurl' => (string) ($git['repositoryurl'] ?? ''),
                'branch' => (string) ($git['branch'] ?? ''),
                'minimal' => isset($git['minimal']),
                'diff' => isset($git['diff']),
                'show_files' => isset($git['show_files']),
                'show_command' => isset($git['show_command']),
                'dryrun' => isset($git['dryrun']),
            ],
            'check' => $this->check,
        ];
    }

    protected function save(array $input): void {
        $action = $input['action'] ?? '';
        if ($action === 'check') {
            $this->check_now();
        } elseif ($action === 'save') {
            $this->save_settings($input);
        } else {
            $this->reject('Unknown action.');
        }
    }

    private function check_now(): void {
        require_once 'pkg-utils.inc';
        set_time_limit(0);
        update_repos();
        $result = get_system_pkg_version(false);
        $this->check = [
            'installed_version' => (string) ($result['installed_version'] ?? ''),
            'version' => (string) ($result['version'] ?? ''),
            'update_available' => ($result['pkg_version_compare'] ?? '') === '<',
            'busy' => isset($result['pkg_busy']),
            'error' => (string) ($result['pkg_version_error'] ?? ''),
        ];
    }

    private function save_settings(array $input): void {
        $wanted = $this->text($input, 'branch');
        $repo = null;
        foreach ($this->repos() as $r) {
            if (trim($r['name']) === $wanted) {
                $repo = $r;
            }
        }
        if ($repo === null) {
            $this->reject('Unknown branch.');
        }
        $git = file_exists('/usr/local/bin/git');
        if ($git) {
            $url = $this->text($input, 'repositoryurl', 512);
            if ($url !== '' && !preg_match('#^(https?|git)://[A-Za-z0-9._~:/@%+-]+$#', $url)) {
                $this->reject('The repository must be an http, https or git URL.');
            }
            $branch = $this->text($input, 'gitbranch');
            if ($branch !== '' && !preg_match('#^[A-Za-z0-9._][A-Za-z0-9._/-]*$#', $branch)) {
                $this->reject('Invalid branch name.');
            }
        }

        $this->set_or_delete('system/firmware/disablecheck', !empty($input['disable_check']));
        if ($git) {
            foreach (['synconupgrade', 'minimal', 'diff', 'show_files', 'show_command', 'dryrun'] as $flag) {
                $this->set_or_delete("system/gitsync/{$flag}", !empty($input[$flag]));
            }
            $this->set_or_delete('system/gitsync/repositoryurl', $url);
            $this->set_or_delete('system/gitsync/branch', $branch);
        }
        foreach (['system/firmware', 'system/gitsync'] as $path) {
            if (empty(config_get_path($path))) {
                config_del_path($path);
            }
        }
        config_set_path('system/pkg_repo_conf_path', $repo['name']);
        pkg_switch_repo();
        pfoui_write_config('Saved system update settings.');
    }
}
