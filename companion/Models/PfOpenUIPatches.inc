<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;
use RESTAPI\Fields\StringField;

/** pfsense-open-ui: System > Patches, through the functions of the System Patches package. */
class PfOpenUIPatches extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        // Patch contents are larger than a settings form.
        $this->input = new StringField(
            default: '',
            allow_empty: true,
            write_only: true,
            sensitive: true,
            maximum_length: 2097152,
        );
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const PATCH_LIMIT = 1048576;

    /** Testing a patch writes a temporary file, so it happens only in a PATCH request, never on a plain read. */
    private bool $test = false;
    private string $output = '';
    private string $message = '';

    private function load(): bool {
        if (!file_exists('/usr/local/pkg/patches.inc')) {
            return false;
        }
        // The package keeps these as globals and may be loaded from inside this method.
        global $git_root_url, $patch_suffix, $patch_dir, $patch_cmd, $rec_patch_dir, $recommended_patches;
        require_once 'itemid.inc';
        require_once 'pkg-utils.inc';
        require_once '/usr/local/pkg/patches.inc';
        return true;
    }

    private function custom(): array {
        return array_values($this->section('installedpackages/patches/item'));
    }

    private function recommended(): array {
        global $recommended_patches;
        return array_values(array_filter((array) $recommended_patches, 'is_patch_for_this_system'));
    }

    protected function state(): array {
        if (!$this->load()) {
            return ['installed' => false, 'custom' => [], 'recommended' => [], 'autoapply_recommended' => false];
        }
        $tests = fn (array $p) => $this->test
            ? ['can_apply' => (bool) patch_test_apply($p), 'can_revert' => (bool) patch_test_revert($p)]
            : [];
        $excluded = array_column($this->section('installedpackages/patches/excluded/item'), 'text');
        return [
            'installed' => true,
            'autoapply_recommended' => config_path_enabled('installedpackages/patches', 'autoapply_recommended'),
            'custom' => array_map(fn ($p) => [
                'uniqid' => (string) ($p['uniqid'] ?? ''),
                'descr' => (string) ($p['descr'] ?? ''),
                'location' => (string) ($p['location'] ?? ''),
                'pathstrip' => (string) ($p['pathstrip'] ?? '2'),
                'basedir' => (string) ($p['basedir'] ?? '/'),
                'ignorewhitespace' => isset($p['ignorewhitespace']),
                'autoapply' => isset($p['autoapply']),
                'has_patch' => !empty($p['patch']),
            ] + (!empty($p['patch']) ? $tests($p) : []), $this->custom()),
            'recommended' => array_map(fn ($p) => [
                'uniqid' => (string) $p['uniqid'],
                'descr' => (string) $p['descr'],
                'links' => array_values($p['links'] ?? []),
                'excluded' => in_array($p['uniqid'], $excluded),
            ] + $tests($p), $this->recommended()),
            'output' => $this->output,
            'message' => $this->message,
        ];
    }

    protected function save(array $input): void {
        if (!$this->load()) {
            $this->reject('The System Patches package is not installed.');
        }
        set_time_limit(0);
        $this->test = true;
        $action = $input['action'] ?? '';
        switch ($action) {
            case 'list':
                return;
            case 'save':
                $this->save_patch($input);
                return;
            case 'autoapply':
                $this->set_or_delete('installedpackages/patches/autoapply_recommended', !empty($input['enabled']));
                pfoui_write_config('System Patches: saved configuration.');
                return;
            case 'exclude':
                $ids = $input['excluded'] ?? [];
                if (!is_array($ids) || array_filter($ids, fn ($i) => !is_string($i))) {
                    $this->reject('Invalid list of patches.');
                }
                refresh_excluded_recommended_patches(array_values($ids));
                return;
            case 'apply_all':
            case 'revert_all':
                $this->all($this->choice($input, 'type', ['custom', 'recommended']), $action === 'apply_all');
                return;
        }

        $type = $this->choice($input, 'type', ['custom', 'recommended']);
        $uniqid = $this->text($input, 'uniqid', 64);
        $patches = $type === 'custom' ? $this->custom() : $this->recommended();
        $index = array_search($uniqid, array_map(fn ($p) => (string) ($p['uniqid'] ?? ''), $patches), true);
        if ($uniqid === '' || $index === false) {
            $this->reject('That patch no longer exists. Reload the list.');
        }
        $patch = $patches[$index];

        switch ($action) {
            case 'view':
                $file = "/usr/local/pkg/patches/" . basename($uniqid) . '.patch';
                $this->output = $type === 'custom'
                    ? (string) base64_decode($patch['patch'] ?? '')
                    : (string) @file_get_contents($file);
                return;
            case 'debug':
                if ($type === 'custom' && empty($patch['patch'])) {
                    $this->reject('Fetch the patch first.');
                }
                $this->output = 'Apply test:' . "\n" . patch_test_apply($patch, true) .
                    "\n\nRevert test:\n" . patch_test_revert($patch, true);
                return;
            case 'apply':
            case 'revert':
                $apply = $action === 'apply';
                if (!($apply ? patch_apply($patch) : patch_revert($patch))) {
                    $this->reject('The patch could not be ' . ($apply ? 'applied.' : 'reverted.'));
                }
                patchlog(($apply ? 'Patch applied' : 'Patch reverted') . patch_descr($patch));
                pfoui_write_config('System Patches: ' . ($apply ? 'applied' : 'reverted') . ' a patch.');
                return;
        }

        if ($type !== 'custom') {
            $this->reject('Unknown action.');
        }
        if ($action === 'fetch') {
            if (empty($patch['location']) || !patch_fetch($patch, $index)) {
                $this->reject('The patch could not be fetched.');
            }
            return;
        }
        if ($action === 'delete') {
            array_splice($patches, $index, 1);
        } elseif ($action === 'move') {
            $other = $index + ($this->choice($input, 'direction', ['up', 'down']) === 'up' ? -1 : 1);
            if ($other < 0 || $other >= count($patches)) {
                return;
            }
            [$patches[$index], $patches[$other]] = [$patches[$other], $patches[$index]];
        } else {
            $this->reject('Unknown action.');
        }
        config_set_path('installedpackages/patches/item', $patches);
        pfoui_write_config('System Patches: saved configuration.');
    }

    private function all(string $type, bool $apply): void {
        $patches = $type === 'custom' ? $this->custom() : $this->recommended();
        // Patch order matters, so revert backwards.
        $done = 0;
        foreach ($apply ? $patches : array_reverse($patches) as $patch) {
            if ($apply ? patch_test_apply($patch) : patch_test_revert($patch)) {
                $done += ($apply ? patch_apply($patch) : patch_revert($patch)) ? 1 : 0;
            }
        }
        $this->message = ($apply ? 'Applied ' : 'Reverted ') . "{$done} {$type} patches.";
        patchlog($this->message);
        pfoui_write_config('System Patches: ' . $this->message);
    }

    private function save_patch(array $input): void {
        $patches = $this->custom();
        $uniqid = $this->text($input, 'uniqid', 64);
        $index = count($patches);
        if ($uniqid !== '') {
            $index = array_search($uniqid, array_column($patches, 'uniqid'), true);
            if ($index === false) {
                $this->reject('That patch no longer exists. Reload the list.');
            }
        }
        $descr = $this->text($input, 'descr');
        // The stock page prints descriptions without escaping them.
        if (strpbrk($descr, '<>') !== false) {
            $this->reject('The description cannot contain < or >.');
        }
        $location = $this->text($input, 'location', 1024);
        if ($location !== '' && !is_commit_id($location) &&
            !(preg_match('#^https?://#i', $location) && is_URL($location))) {
            $this->reject('The supplied commit ID or URL appears to be invalid.');
        }
        $text = $input['patch'] ?? '';
        if (!is_string($text) || strlen($text) > self::PATCH_LIMIT) {
            $this->reject('The patch contents are too large.');
        }
        $text = str_replace("\r", '', $text);
        if ($text === '' && $location === '') {
            $this->reject('Enter the patch contents, or a URL or commit ID.');
        }
        if ($location !== '' && $descr === '') {
            $this->reject('Enter a description.');
        }
        $pathstrip = $this->number($input, 'pathstrip', 0, 20);
        $basedir = $this->text($input, 'basedir', 1024) ?: '/';
        if ($basedir[0] !== '/' || !is_dir($basedir)) {
            $this->reject('The base directory must exist and be a directory.');
        }

        $location = $location === '' ? '' : patch_fixup_url($location);
        $patch = [
            'descr' => $descr,
            'location' => $location,
            'pathstrip' => $pathstrip === '' || ($pathstrip === '0' && $location !== '' && is_github_url($location))
                ? '2' : $pathstrip,
            'basedir' => $basedir,
            'uniqid' => $uniqid !== '' ? $uniqid : uniqid(),
        ];
        if ($text !== '') {
            $patch['patch'] = base64_encode($text);
        }
        foreach (['ignorewhitespace', 'autoapply'] as $flag) {
            if (!empty($input[$flag])) {
                $patch[$flag] = true;
            }
        }
        $patches[$index] = $patch;
        config_set_path('installedpackages/patches/item', $patches);
        pfoui_write_config('System Patches: edited a patch.');
        if (isset($patch['autoapply'])) {
            patch_add_shellcmd();
        }
    }
}
