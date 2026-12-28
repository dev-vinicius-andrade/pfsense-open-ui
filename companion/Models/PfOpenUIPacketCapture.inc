<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\IntegerField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ServerError;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Diagnostics > Packet Capture. It builds the filter with pfSense's own classes and keeps the files
 * where that page keeps them, so a capture started in one of the two can be stopped and read in the other.
 */
class PfOpenUIPacketCapture extends Model {
    private const PROCESS = '^\/usr\/sbin\/tcpdump.*-w -';
    private const VIEW_LIMIT = 1048576;
    private const DOWNLOAD_LIMIT = 67108864;
    private const VIEW_DETAILS = ['normal' => '-q', 'medium' => '-v', 'high' => '-vv', 'full' => '-vv -e'];
    private const VIEW_TYPES = [
        'default', 'aodv', 'carp', 'cnfp', 'lmp', 'pgm', 'pgm_zmtp1', 'resp', 'radius', 'rpc', 'rtp', 'rtcp', 'snmp',
        'tftp', 'vat', 'wb', 'zmtp1', 'vxlan',
    ];

    public StringField $action;
    public StringField $interface;
    public StringField $preset;
    public BooleanField $exclude_untagged;
    public BooleanField $include_tagged;
    public IntegerField $vlan_level;
    public StringField $rules;
    public IntegerField $count;
    public IntegerField $length;
    public BooleanField $promiscuous;
    public StringField $view_detail;
    public StringField $view_type;
    public BooleanField $lookup;
    public BooleanField $running;
    public StringField $command;
    public StringField $interfaces;
    public BooleanField $has_capture;
    public IntegerField $started;
    public IntegerField $stopped;
    public IntegerField $size;
    public StringField $output;
    public BooleanField $truncated;
    public StringField $filename;
    public StringField $content;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->action = new StringField(required: true, choices: ['status', 'start', 'stop', 'view', 'download', 'clear']);
        $this->interface = new StringField(default: '', allow_empty: true, help_text: 'The port, such as em0.');
        $this->preset = new StringField(default: 'custom', choices: ['custom', 'any', 'untagged', 'tagged']);
        $this->exclude_untagged = new BooleanField(default: false);
        $this->include_tagged = new BooleanField(default: false);
        $this->vlan_level = new IntegerField(default: 1, minimum: 1, maximum: 9);
        $this->rules = new StringField(
            default: '[]',
            allow_empty: true,
            maximum_length: 8192,
            help_text: 'JSON list of {tagged, type, match, value}; values are separated by spaces.',
        );
        $this->count = new IntegerField(default: 1000, minimum: 0, maximum: 10000000, help_text: '0 for no limit.');
        $this->length = new IntegerField(default: 0, minimum: 0, maximum: 262144, help_text: '0 for no limit.');
        $this->promiscuous = new BooleanField(default: true);
        $this->view_detail = new StringField(default: 'normal', choices: array_keys(self::VIEW_DETAILS));
        $this->view_type = new StringField(default: 'default', choices: self::VIEW_TYPES);
        $this->lookup = new BooleanField(default: false);

        $this->running = new BooleanField(default: false, read_only: true);
        $this->command = new StringField(default: '', allow_empty: true, read_only: true, maximum_length: 65536);
        $this->interfaces = new StringField(default: '[]', read_only: true, maximum_length: 1048576);
        $this->has_capture = new BooleanField(default: false, read_only: true);
        $this->started = new IntegerField(default: 0, read_only: true);
        $this->stopped = new IntegerField(default: 0, read_only: true);
        $this->size = new IntegerField(default: 0, read_only: true);
        $this->output = new StringField(default: '', allow_empty: true, read_only: true, maximum_length: 8388608);
        $this->truncated = new BooleanField(default: false, read_only: true);
        $this->filename = new StringField(default: null, allow_null: true, read_only: true);
        $this->content = new StringField(default: null, allow_null: true, read_only: true, maximum_length: 134217728);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        require_once 'pfsense-utils.inc';
        require_once '/usr/local/pfSense/include/www/diag_packet_capture.inc';
        set_time_limit(0);

        match ($this->action->value) {
            'start' => $this->start(),
            'stop' => $this->stop(),
            'view' => $this->view(),
            'download' => $this->download(),
            'clear' => $this->clear(),
            default => null,
        };
        $this->report_status();
    }

    private static function refuse(string $message): ValidationError {
        return new ValidationError(message: $message, response_id: 'PFOPENUI_CAPTURE_REFUSED');
    }

    private static function processes(): array {
        return array_values(get_pgrep_output(self::PROCESS));
    }

    /** The capture or decoded files, oldest first. The names carry the date. */
    private static function files(string $extension): array {
        $files = [];
        foreach (glob(g_get('tmp_path') . "/packetcapture-*.{$extension}") as $file) {
            if (is_file($file) and preg_match('/-(\d{14})\.[a-z]+$/', $file, $found)) {
                $files[$found[1] . $file] = $file;
            }
        }
        ksort($files, SORT_STRING);
        return array_values($files);
    }

    private static function last(string $extension): ?string {
        $files = self::files($extension);
        return $files ? end($files) : null;
    }

    private function view_options(): string {
        $options = $this->lookup->value ? '' : ' -n';
        $options .= ' ' . self::VIEW_DETAILS[$this->view_detail->value];
        if ($this->view_type->value !== 'default') {
            $options .= ' -T ' . escapeshellarg($this->view_type->value);
        }
        return $options;
    }

    /** The filter expression, built by the functions of the pfSense page. */
    private function expression(string $interface): string {
        $vlan_supported = !preg_match(
            '/^(lo\d+|gif\d+|gre\d+|ppp\d+|pppoe\d+|pptp\d+|l2tp\d+|enc\d+|ipsec\d+|ovpn[sc]\d+|tun_wg\d+|tailscale\d+)/i',
            $interface,
        );
        $presets = ['any' => PCAP_FPRESET_ANY, 'untagged' => PCAP_FPRESET_UNTAGGED, 'tagged' => PCAP_FPRESET_TAGGED];
        $types = [
            'ipaddress' => PCAP_TYPE_IPADDRESS, 'protocol' => PCAP_TYPE_PROTOCOL, 'port' => PCAP_TYPE_PORT,
            'macaddress' => PCAP_TYPE_MACADDRESS, 'ethertype' => PCAP_TYPE_ETHERTYPE, 'tag' => PCAP_TYPE_VLAN,
        ];
        $matches = [
            'any' => PCAP_MATCH_ATTR_ANYOF, 'all' => PCAP_MATCH_ATTR_ALLOF, 'none' => PCAP_MATCH_ATTR_NONEOF,
            'or_any' => PCAP_MATCH_TYPE_ANYOF, 'or_all' => PCAP_MATCH_TYPE_ALLOF,
        ];

        try {
            if (isset($presets[$this->preset->value])) {
                $attributes = [
                    new \FilterAttribute(PCAP_SECTION_FPRESET, $presets[$this->preset->value], PCAP_TYPE_APRESET),
                ];
                return get_expression_string($attributes, $vlan_supported);
            }

            $rules = json_decode($this->rules->value ?: '[]', true);
            if (!is_array($rules) or count($rules) > 32) {
                throw self::refuse('The filter rules are not a list.');
            }

            $level = $this->vlan_level->value;
            $attributes = [
                new \FilterAttribute(
                    PCAP_SECTION_UNTAGGED,
                    $this->exclude_untagged->value ? PCAP_MATCH_SECT_NONE : PCAP_MATCH_SECT_ANYOF,
                    PCAP_TYPE_SMATCH,
                ),
                new \FilterAttribute(
                    $level,
                    $this->include_tagged->value ? PCAP_MATCH_SECT_ANYOF : PCAP_MATCH_SECT_NONE,
                    PCAP_TYPE_SMATCH,
                ),
            ];
            foreach ($rules as $rule) {
                $type = $rule['type'] ?? null;
                $match = $rule['match'] ?? 'any';
                $value = $rule['value'] ?? '';
                $tagged = ($rule['tagged'] ?? false) === true;
                if (
                    !is_string($type) or !isset($types[$type]) or
                    !is_string($match) or !isset($matches[$match]) or
                    !is_string($value) or !preg_match('/^[0-9A-Za-z.:\/ +_-]*$/', $value) or
                    ($type === 'tag' and !$tagged)
                ) {
                    throw self::refuse('A filter rule is not valid.');
                }
                if (trim($value) === '') {
                    continue;
                }
                $attribute = new \FilterAttribute(
                    $tagged ? $level : PCAP_SECTION_UNTAGGED,
                    $matches[$match],
                    $types[$type],
                );
                $attribute->setInputString($value);
                $attributes[] = $attribute;
            }
            return get_expression_string($attributes, $vlan_supported);
        } catch (ValidationError $error) {
            throw $error;
        } catch (\Exception $error) {
            throw self::refuse($error->getMessage());
        }
    }

    private function start(): void {
        $interface = $this->interface->value;
        if (!array_key_exists($interface, get_interfaces_sorted()) or !preg_match('/^[a-z0-9_.]+$/i', $interface)) {
            throw self::refuse('No valid interface selected.');
        }
        if (self::processes()) {
            throw self::refuse('A capture is already running.');
        }

        $expression = $this->expression($interface);
        $filter = $expression === '' ? '' : escapeshellarg($expression);
        $port = escapeshellarg($interface);
        if ($filter !== '') {
            exec("/usr/sbin/tcpdump -i {$port} -d {$filter} 2>&1", $compiled, $code);
            if ($code !== 0) {
                throw self::refuse('tcpdump refused the filter: ' . mb_convert_encoding(end($compiled), 'UTF-8', 'UTF-8'));
            }
        }

        $suffix = '-' . date('YmdHis');
        $root = g_get('tmp_path');
        $pcap = "{$root}/packetcapture-{$interface}{$suffix}.pcap";
        $type = $this->view_type->value === 'default' ? '' : '-' . $this->view_type->value;
        $lookup = $this->lookup->value ? '-lookup' : '';
        $plog = "{$root}/packetcapture-{$this->view_detail->value}{$lookup}{$type}{$suffix}.plog";
        unlink_if_exists($pcap);
        unlink_if_exists($plog);

        $capture = "/usr/sbin/tcpdump -ni {$port}";
        $capture .= $this->promiscuous->value ? '' : ' -p';
        $capture .= $this->count->value ? ' -c ' . escapeshellarg((string) $this->count->value) : '';
        $capture .= $this->length->value ? ' -s ' . escapeshellarg((string) $this->length->value) : '';
        $capture .= " -U -w - {$filter}";
        mwexec_bg(
            "{$capture} | /usr/bin/tee " . escapeshellarg($pcap) . ' | /usr/sbin/tcpdump -l' . $this->view_options() .
                ' -r - | /usr/bin/tee ' . escapeshellarg($plog),
        );
        usleep(500000);
    }

    private function stop(): void {
        mwexec("/bin/pkill -f '" . self::PROCESS . "'");
        usleep(500000);
    }

    /** The packets as text: what has been decoded so far, or the last capture read again with the chosen options. */
    private function view(): void {
        if (self::processes()) {
            $plog = self::last('plog');
            if (!$plog) {
                return;
            }
            $size = filesize($plog);
            $this->truncated->value = $size > self::VIEW_LIMIT;
            $text = (string) file_get_contents($plog, offset: max(0, $size - self::VIEW_LIMIT));
        } else {
            $pcap = self::last('pcap');
            if (!$pcap) {
                throw self::refuse('There is no capture to show.');
            }
            $text = (string) shell_exec(
                '/usr/sbin/tcpdump' . $this->view_options() . ' -r ' . escapeshellarg($pcap) .
                    ' 2>/dev/null | /usr/bin/head -c ' . (self::VIEW_LIMIT + 1),
            );
            $this->truncated->value = strlen($text) > self::VIEW_LIMIT;
            $text = substr($text, 0, self::VIEW_LIMIT);
        }
        $this->output->value = mb_convert_encoding($text, 'UTF-8', 'UTF-8');
    }

    private function download(): void {
        $pcap = self::last('pcap');
        if (!$pcap or self::processes()) {
            throw self::refuse('There is no finished capture to download.');
        }
        if (filesize($pcap) > self::DOWNLOAD_LIMIT) {
            throw new ServerError(
                message: 'The capture is over 64 MiB. Capture fewer packets, or copy it from the firewall: ' . $pcap,
                response_id: 'PFOPENUI_CAPTURE_TOO_LARGE',
            );
        }
        $this->filename->value = basename($pcap);
        $this->content->value = base64_encode((string) file_get_contents($pcap));
    }

    private function clear(): void {
        if (self::processes()) {
            throw self::refuse('Stop the capture first.');
        }
        foreach (array_merge(self::files('pcap'), self::files('plog')) as $file) {
            unlink_if_exists($file);
        }
    }

    private function report_status(): void {
        clearstatcache();
        $processes = self::processes();
        $this->running->value = !empty($processes);
        $this->command->value = $processes ? mb_convert_encoding($processes[0], 'UTF-8', 'UTF-8') : '';

        $interfaces = [];
        foreach (get_interfaces_sorted() as $port => $label) {
            $interfaces[] = ['value' => (string) $port, 'label' => (string) $label];
        }
        $this->interfaces->value = json_encode($interfaces);

        $pcap = self::last('pcap');
        if ($pcap) {
            $this->has_capture->value = true;
            $this->started->value = (int) strtotime(substr($pcap, -19, 14));
            $this->stopped->value = (int) filemtime($pcap);
            $this->size->value = (int) filesize($pcap);
        }
    }
}
