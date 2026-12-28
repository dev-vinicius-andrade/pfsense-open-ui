<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\IntegerField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: Diagnostics > Traceroute, DNS Lookup and Test Port. Every value is checked against pfSense's own
 * validators or a fixed list before it reaches a command, and is escaped there.
 */
class PfOpenUINetworkTool extends Model {
    public StringField $tool;
    public StringField $host;
    public StringField $protocol;
    public StringField $source;
    public IntegerField $ttl;
    public BooleanField $resolve;
    public BooleanField $use_icmp;
    public IntegerField $port;
    public IntegerField $source_port;
    public BooleanField $show_text;
    public BooleanField $success;
    public StringField $output;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_internal';
        $this->many = false;

        $this->tool = new StringField(required: true, choices: ['sources', 'traceroute', 'dns', 'port']);
        $this->host = new StringField(default: '', allow_empty: true, maximum_length: 253);
        $this->protocol = new StringField(default: 'ipv4', choices: ['ipv4', 'ipv6']);
        $this->source = new StringField(default: '', allow_empty: true, help_text: 'Empty for any.');
        $this->ttl = new IntegerField(default: 18, minimum: 1, maximum: 64);
        $this->resolve = new BooleanField(default: false);
        $this->use_icmp = new BooleanField(default: false);
        $this->port = new IntegerField(default: 0, minimum: 0, maximum: 65535);
        $this->source_port = new IntegerField(default: 0, minimum: 0, maximum: 65535, help_text: '0 for any.');
        $this->show_text = new BooleanField(default: false);

        $this->success = new BooleanField(default: false, read_only: true);
        $this->output = new StringField(default: '', allow_empty: true, read_only: true, maximum_length: 8388608);

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_internal(): array {
        return [];
    }

    public function _create(): void {
        require_once 'pfsense-utils.inc';
        require_once 'system.inc';
        set_time_limit(0);

        match ($this->tool->value) {
            'sources' => $this->sources(),
            'traceroute' => $this->traceroute(),
            'dns' => $this->dns(),
            'port' => $this->port_test(),
        };
    }

    private static function refuse(string $message): ValidationError {
        return new ValidationError(message: $message, response_id: 'PFOPENUI_NETWORK_REFUSED');
    }

    private static function text(string $value): string {
        return mb_convert_encoding($value, 'UTF-8', 'UTF-8');
    }

    /** An address or a host name, never something a command could take as an option. */
    private function checked_host(): string {
        $host = trim($this->host->value);
        if (preg_match('/[^\x20-\x7e]/', $host)) {
            $host = (string) idn_to_ascii($host);
        }
        if ($host === '' or $host[0] === '-' or (!is_ipaddr($host) and !is_hostname($host))) {
            throw self::refuse('Host must be a valid hostname or IP address.');
        }
        return $host;
    }

    private function checked_family(string $host): void {
        if (
            ($this->protocol->value === 'ipv4' and is_ipaddrv6($host)) or
            ($this->protocol->value === 'ipv6' and is_ipaddrv4($host))
        ) {
            throw self::refuse('The address does not match the chosen IP protocol.');
        }
    }

    /** The address to send from, or an empty string to let the system choose. */
    private function source_address(bool $v6): string {
        $source = $this->source->value;
        if ($source === '') {
            return '';
        }
        if (!array_key_exists($source, get_possible_traffic_source_addresses(true))) {
            throw self::refuse('Unknown source address.');
        }
        if (is_ipaddr($source)) {
            return $source;
        }
        return (string) ($v6 ? get_interface_ipv6($source) : get_interface_ip($source));
    }

    private function sources(): void {
        $sources = [];
        foreach (get_possible_traffic_source_addresses(true) as $value => $label) {
            $sources[] = ['value' => (string) $value, 'label' => html_entity_decode((string) $label)];
        }
        $this->success->value = true;
        $this->output->value = json_encode($sources);
    }

    private function traceroute(): void {
        $host = $this->checked_host();
        $this->checked_family($host);
        $v6 = $this->protocol->value === 'ipv6';

        $command = $v6 ? '/usr/sbin/traceroute6' : '/usr/sbin/traceroute';
        if (!$this->resolve->value) {
            $command .= ' -n';
        } elseif ($v6) {
            $command .= ' -l';
        }
        $source = $this->source_address($v6);
        if ($source !== '') {
            $command .= ' -s ' . escapeshellarg($source);
        }
        $command .= ' -w 2';
        $command .= $this->use_icmp->value ? ' -I' : '';
        $command .= ' -m ' . escapeshellarg((string) $this->ttl->value) . ' ' . escapeshellarg($host);

        exec("{$command} 2>&1", $lines, $code);
        $this->success->value = $code === 0;
        $this->output->value = self::text(implode("\n", $lines));
    }

    private function dns(): void {
        $host = $this->checked_host();

        $records = [];
        if (is_ipaddr($host)) {
            $name = gethostbyaddr($host);
            if ($name and $name !== $host) {
                $records[] = ['type' => 'PTR', 'data' => self::text($name)];
            }
        } else {
            foreach (resolve_host_addresses($host) as $record) {
                $records[] = ['type' => (string) $record['type'], 'data' => self::text((string) $record['data'])];
            }
        }

        $servers = [];
        foreach (get_dns_nameservers(false, true) as $server) {
            $server = trim($server);
            if (!is_ipaddr($server)) {
                continue;
            }
            $time = exec(
                '/usr/bin/drill ' . escapeshellarg($host) . ' ' . escapeshellarg("@{$server}") .
                    " | /usr/bin/grep Query | /usr/bin/cut -d':' -f2",
            );
            $servers[] = ['server' => $server, 'time' => trim((string) $time)];
        }

        $this->success->value = !empty($records);
        $this->output->value = json_encode(['records' => $records, 'servers' => $servers]);
    }

    private function port_test(): void {
        $host = $this->checked_host();
        $this->checked_family($host);
        $v6 = is_ipaddrv6($host) || (!is_ipaddrv4($host) && $this->protocol->value === 'ipv6');
        if (!is_port((string) $this->port->value)) {
            throw self::refuse('Please enter a valid port number.');
        }

        $command = '/usr/bin/nc -w 10';
        $command .= $this->show_text->value ? '' : ' -z';
        $command .= $v6 ? ' -6' : ' -4';
        if ($this->source_port->value) {
            $command .= ' -p ' . escapeshellarg((string) $this->source_port->value);
        }
        $source = $this->source_address($v6);
        if ($source !== '') {
            $command .= ' -s ' . escapeshellarg($source);
            $scope = get_ll_scope($source);
            if (!empty($scope) and !str_contains($host, '%')) {
                $host .= "%{$scope}";
            }
        }
        $command .= ' ' . escapeshellarg($host) . ' ' . escapeshellarg((string) $this->port->value);

        # The exit code of nc is needed, so the text is cut here and not by a pipe.
        exec("{$command} 2>&1 </dev/null", $lines, $code);
        $this->success->value = $code === 0;
        $this->output->value = self::text(substr(implode("\n", $lines), 0, 65536));
    }
}
