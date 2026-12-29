<?php

namespace RESTAPI\Models;

require_once __DIR__ . '/PfOpenUIConfigWrite.php';
require_once __DIR__ . '/PfOpenUIJsonTrait.php';

use RESTAPI\Core\Model;

/** pfsense-open-ui: Status > Monitoring: the RRD history, saved views and graphing settings. */
class PfOpenUIGraphs extends Model {
    use PfOpenUIJsonTrait;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->setup_json_fields();
        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private const DIRECTORY = '/var/db/rrd/';
    private const PERIODS = ['-1h', '-8h', '-1d', '-2d', '-1w', '-1m', '-3m', '-1y', '-4y', 'custom'];
    private const RESOLUTIONS = ['60' => '1min', '300' => '5min', '3600' => '1hour', '86400' => '1day'];

    private ?array $graph = null;

    private function databases(): array {
        $names = array_map(fn ($f) => basename($f, '.rrd'), glob(self::DIRECTORY . '*.rrd') ?: []);
        sort($names);
        return $names;
    }

    /**
     * Saved views are stored as view0, view1, ..., as the stock page does. A plain list here makes pfSense write an
     * invalid config.xml, because savedviews is not one of its list tags.
     */
    private function keyed(array $views): array {
        $keyed = [];
        foreach (array_values($views) as $index => $view) {
            $keyed["view{$index}"] = $view;
        }
        return $keyed;
    }

    private function slug(string $title): string {
        return strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', $title), '-'));
    }

    private function view(string $query): array {
        parse_str($query, $q);
        return [
            'left' => (string) ($q['left'] ?? ''),
            'right' => (string) ($q['right'] ?? ''),
            'period' => (string) ($q['timePeriod'] ?? '-1d'),
            'resolution' => (string) ($q['resolution'] ?? '300'),
        ];
    }

    protected function state(): array {
        $views = array_map(
            fn ($v) => ['title' => (string) ($v['title'] ?? '')] + $this->view((string) ($v['category'] ?? '')),
            array_values($this->section('rrd/savedviews')),
        );
        return [
            'enabled' => config_path_enabled('rrd'),
            'databases' => $this->databases(),
            'default_view' => $this->view((string) config_get_path('rrd/category', 'left=system-processor')),
            'views' => $views,
            'graph' => $this->graph,
        ];
    }

    protected function save(array $input): void {
        switch ($input['action'] ?? '') {
            case 'fetch':
                $this->graph = $this->fetch($input);
                return;
            case 'save_view':
            case 'save_default':
                $this->save_view($input);
                return;
            case 'delete_view':
                $slug = $this->slug($this->text($input, 'title'));
                $views = array_values(array_filter(
                    $this->section('rrd/savedviews'),
                    fn ($v) => $this->slug((string) ($v['title'] ?? '')) !== $slug,
                ));
                $this->set_or_delete('rrd/savedviews', $views ? $this->keyed($views) : '');
                pfoui_write_config('Removed a saved graph view.');
                return;
            case 'enable':
                require_once 'rrd.inc';
                $enabled = !empty($input['enabled']);
                $this->set_or_delete('rrd/enable', $enabled);
                pfoui_write_config('RRD graphing has been ' . ($enabled ? 'enabled.' : 'disabled.'));
                enable_rrd_graphing();
                return;
            case 'reset':
                require_once 'rrd.inc';
                require_once 'gwlb.inc';
                foreach (glob(self::DIRECTORY . '*') ?: [] as $file) {
                    if (is_file($file)) {
                        unlink($file);
                    }
                }
                enable_rrd_graphing();
                setup_gateways_monitor();
                return;
        }
        $this->reject('Unknown action.');
    }

    private function selection(array $input, string $key): string {
        $name = $this->text($input, $key, 128);
        if ($name !== '' && !in_array($name, $this->databases(), true)) {
            $this->reject('Unknown graph.');
        }
        return $name;
    }

    private function save_view(array $input): void {
        $query = http_build_query([
            'left' => $this->selection($input, 'left'),
            'right' => $this->selection($input, 'right'),
            'resolution' => $this->choice($input, 'resolution', array_map('strval', array_keys(self::RESOLUTIONS))),
            'timePeriod' => $this->choice($input, 'period', array_diff(self::PERIODS, ['custom'])),
            'startDate' => '', 'endDate' => '', 'startTime' => '0', 'endTime' => '0',
            'graphtype' => 'line', 'invert' => 'true', 'refresh-interval' => '0',
        ]);
        if ($input['action'] === 'save_default') {
            config_set_path('rrd/category', $query);
        } else {
            $title = $this->text($input, 'title', 64);
            $slug = $this->slug($title);
            if ($slug === '' || strpbrk($title, '<>') !== false) {
                $this->reject('Enter a name for the view.');
            }
            $views = array_values($this->section('rrd/savedviews'));
            $views = array_values(array_filter($views, fn ($v) => $this->slug((string) ($v['title'] ?? '')) !== $slug));
            $views[] = ['title' => $title, 'category' => $query];
            config_set_path('rrd/savedviews', $this->keyed($views));
        }
        pfoui_write_config('Saved a graph view.');
    }

    private function fetch(array $input): array {
        $period = $this->choice($input, 'period', self::PERIODS);
        $series = [];
        foreach (['left' => 1, 'right' => 2] as $side => $axis) {
            $name = $this->selection($input, $side);
            if ($name === '') {
                continue;
            }
            $file = self::DIRECTORY . $name . '.rrd';
            $info = rrd_info($file);
            $last = (int) ($info['last_update'] ?? time());
            if ($period === 'custom') {
                $start = (int) $this->number($input, 'start', 0, 4102444800);
                $end = min((int) $this->number($input, 'end', 0, 4102444800), $last);
                if ($start >= $end) {
                    $this->reject('The start must be before the end and before the last recorded value.');
                }
                $options = ['AVERAGE', '-a', '-s', (string) $start, '-e', (string) $end];
            } else {
                $resolution = $this->choice($input, 'resolution', array_map('strval', array_keys(self::RESOLUTIONS)));
                $step = self::RESOLUTIONS[$resolution];
                $options = ['AVERAGE', '-a', '-r', $resolution, '-s', "end{$period}+{$step}", '-e', "{$last}-{$step}"];
            }
            $result = rrd_fetch($file, $options);
            if (!$result) {
                $this->reject('The graph data could not be read: ' . rrd_error());
            }
            $category = explode('-', $name)[1] ?? '';
            foreach ($result['data'] as $ds => $points) {
                $multiplier = $category === 'traffic' ? 8 : (in_array($ds, ['delay', 'stddev'], true) ? 1000 : 1);
                $values = [];
                foreach ($points as $time => $value) {
                    $values[] = [(int) $time, is_nan($value) ? null : round($value * $multiplier, 4)];
                }
                $series[] = ['name' => (string) $ds, 'database' => $name, 'category' => $category, 'axis' => $axis,
                    'values' => $values];
            }
        }
        if (!$series) {
            $this->reject('Choose at least one graph.');
        }
        return ['series' => $series];
    }
}
