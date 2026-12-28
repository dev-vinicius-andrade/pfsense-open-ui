<?php

namespace RESTAPI\Models;

use RESTAPI\Core\Model;
use RESTAPI\Fields\BooleanField;
use RESTAPI\Fields\IntegerField;
use RESTAPI\Fields\InterfaceField;
use RESTAPI\Fields\StringField;
use RESTAPI\Responses\ValidationError;

/**
 * pfsense-open-ui: NPt (IPv6 network prefix translation) rules, written with the same functions as
 * Firewall > NAT > NPt. POST /api/v2/firewall/apply applies them.
 */
class PfOpenUINPtRule extends Model {
    public InterfaceField $interface;
    public BooleanField $disabled;
    public StringField $descr;
    public StringField $src;
    public IntegerField $srcmask;
    public BooleanField $srcnot;
    public StringField $dsttype;
    public StringField $dst;
    public IntegerField $dstmask;
    public BooleanField $dstnot;

    public function __construct(mixed $id = null, mixed $parent_id = null, mixed $data = [], ...$options) {
        $this->internal_callable = 'get_rules';
        $this->many = true;
        $this->subsystem = 'natconf';

        $flag = fn(string $help) => new BooleanField(
            default: false,
            indicates_true: true,
            indicates_false: false,
            help_text: $help,
        );

        $this->interface = new InterfaceField(required: true, help_text: 'The interface the rule applies to.');
        $this->disabled = $flag('Disables the rule.');
        $this->descr = new StringField(default: '', allow_empty: true, help_text: 'A description.');
        $this->src = new StringField(required: true, help_text: 'The internal IPv6 prefix.');
        $this->srcmask = new IntegerField(default: 64, minimum: 1, maximum: 128, help_text: 'Internal prefix length.');
        $this->srcnot = $flag('Inverts the internal prefix match.');
        $this->dsttype = new StringField(
            default: 'network',
            help_text: '`network` for the prefix in `dst`, or an interface that tracks a delegated prefix.',
        );
        $this->dst = new StringField(default: '', allow_empty: true, help_text: 'The external IPv6 prefix.');
        $this->dstmask = new IntegerField(default: 64, minimum: 1, maximum: 128, help_text: 'External prefix length.');
        $this->dstnot = $flag('Inverts the external prefix match.');

        parent::__construct($id, $parent_id, $data, ...$options);
    }

    private static function load(): void {
        require_once '/usr/local/pfSense/include/www/firewall_nat_npt.inc';
    }

    public function get_rules(): array {
        self::load();
        $rows = [];
        foreach (array_keys(get_anynat_rules_list('npt')) as $id) {
            $rule = getnptNATRule($id);
            $special = (bool) get_specialnet((string) $rule['dst']);
            $rows[$id] = [
                'interface' => $rule['interface'],
                'disabled' => (bool) $rule['disabled'],
                'descr' => (string) $rule['descr'],
                'src' => (string) $rule['src'],
                'srcmask' => (int) ($rule['srcmask'] ?: 128),
                'srcnot' => (bool) $rule['srcnot'],
                'dsttype' => $special ? $rule['dst'] : 'network',
                'dst' => $special ? '' : (string) $rule['dst'],
                'dstmask' => (int) ($rule['dstmask'] ?: 128),
                'dstnot' => (bool) $rule['dstnot'],
            ];
        }

        return $rows;
    }

    public function get_next_id(): int {
        self::load();
        return count(get_anynat_rules_list('npt'));
    }

    public function validate_extra(): void {
        $type = $this->dsttype->value;
        if (!is_ipaddrv6($this->src->value)) {
            throw new ValidationError(
                message: 'Field `src` must be an IPv6 prefix.',
                response_id: 'PFOPENUI_NPT_BAD_SOURCE',
            );
        }
        if ($type === 'network') {
            if (!is_ipaddrv6($this->dst->value)) {
                throw new ValidationError(
                    message: 'Field `dst` must be an IPv6 prefix.',
                    response_id: 'PFOPENUI_NPT_BAD_DESTINATION',
                );
            }
        } elseif (
            config_get_path("interfaces/{$type}/ipaddrv6") !== 'track6' or
            !get_interface_track6ip($type)
        ) {
            throw new ValidationError(
                message: 'Field `dsttype` must be `network` or an interface with a delegated prefix.',
                response_id: 'PFOPENUI_NPT_BAD_DESTINATION_TYPE',
            );
        }
    }

    /** Hands the rule to the function behind the pfSense edit page, which validates it again. */
    private function save(?int $id): void {
        self::load();
        $post = [
            'interface' => $this->interface->to_internal(),
            'descr' => $this->descr->value,
            'src' => $this->src->value,
            'srcmask' => $this->srcmask->value,
            'srcnot' => $this->srcnot->value,
            'dsttype' => $this->dsttype->value,
            'dst' => $this->dst->value,
            'dstmask' => $this->dstmask->value,
            'dstnot' => $this->dstnot->value,
        ];
        # pfSense only looks whether the key is there.
        if ($this->disabled->value) {
            $post['disabled'] = true;
        }

        $result = json_decode(savenptNATrule($post, $id, true), true);
        if (!empty($result['input_errors'])) {
            throw new ValidationError(
                message: implode(' ', $result['input_errors']),
                response_id: 'PFOPENUI_NPT_REFUSED',
            );
        }
    }

    public function _create(): void {
        $this->save(null);
    }

    public function _update(): void {
        $this->save((int) $this->id);
    }

    public function _delete(): void {
        self::load();
        deletenptNATrule(['id' => (int) $this->id], true);
    }

    public function apply(): void {
        self::load();
        applynptNATrules();
    }
}
