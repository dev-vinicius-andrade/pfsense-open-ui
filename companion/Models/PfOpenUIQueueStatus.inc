<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\IntegerField;
use RESTAPI\Fields\StringField;

/**
 * pfsense-open-ui: the ALTQ queue counters, read with the same function as Status > Queues.
 */
class PfOpenUIQueueStatus extends Model {
    public StringField $interface;
    public StringField $name;
    public StringField $parent;
    public IntegerField $packets;
    public IntegerField $bytes;
    public IntegerField $dropped;
    public IntegerField $queue_length;
    public IntegerField $queue_limit;
    public IntegerField $borrows;
    public IntegerField $suspends;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_queues';
        $this->many = true;

        $this->interface = new StringField(read_only: true, help_text: 'The interface the queue is on.');
        $this->name = new StringField(read_only: true, help_text: 'The name of the queue.');
        $this->parent = new StringField(read_only: true, allow_null: true, help_text: 'The queue this one is in.');
        $this->packets = new IntegerField(read_only: true, help_text: 'Packets sent.');
        $this->bytes = new IntegerField(read_only: true, help_text: 'Bytes sent.');
        $this->dropped = new IntegerField(read_only: true, help_text: 'Packets dropped.');
        $this->queue_length = new IntegerField(read_only: true, help_text: 'Packets waiting.');
        $this->queue_limit = new IntegerField(read_only: true, help_text: 'Packets the queue holds.');
        $this->borrows = new IntegerField(read_only: true, help_text: 'Times bandwidth was borrowed.');
        $this->suspends = new IntegerField(read_only: true, help_text: 'Times the queue was suspended.');

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    public function get_queues(): array {
        require_once 'shaper.inc';
        if (!config_get_path('shaper/queue')) {
            return [];
        }

        $rows = [];
        foreach (get_queue_stats()['interfacestats'] ?? [] as $realif => $queues) {
            $interface = convert_real_interface_to_friendly_interface_name($realif) ?: $realif;
            $parents = [];
            foreach ($queues as $name => $queue) {
                foreach ($queue['contains'] ?? [] as $child) {
                    $parents[$child] = $name;
                }
            }
            foreach ($queues as $name => $queue) {
                $rows[] = [
                    'interface' => (string) $interface,
                    'name' => (string) $name,
                    'parent' => $parents[$name] ?? null,
                    'packets' => (int) ($queue['pkts'] ?? 0),
                    'bytes' => (int) ($queue['bytes'] ?? 0),
                    'dropped' => (int) ($queue['droppedpkts'] ?? 0),
                    'queue_length' => (int) ($queue['qlengthitems'] ?? 0),
                    'queue_limit' => (int) ($queue['qlengthsize'] ?? 0),
                    'borrows' => (int) ($queue['borrows'] ?? 0),
                    'suspends' => (int) ($queue['suspends'] ?? 0),
                ];
            }
        }

        return $rows;
    }
}
