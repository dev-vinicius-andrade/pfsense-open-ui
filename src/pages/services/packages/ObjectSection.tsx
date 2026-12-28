import type { ReactNode } from 'react';
import { ListSection } from '@/components/shared/ListSection';
import { SpecForm } from '@/components/shared/SpecForm';
import { deleteItem, fetchList, fetchObject, saveItem, type Item } from '@/api/modules/packageServices';
import type { FormValues } from '@/api/modules/openui';
import { toBody, toValues, type PackageField } from './specs';

/** What the dialog holds: the stored object, and what was typed once something was. */
type Draft = Record<string, unknown> & { id?: number; $values?: FormValues };

const PREFIX = 'first_';
const unprefixed = (values: FormValues): FormValues =>
  Object.fromEntries(Object.entries(values).filter(([k]) => k.startsWith(PREFIX)).map(([k, v]) => [k.slice(PREFIX.length), v]));

export interface ObjectSectionProps {
  title: string;
  noun: string;
  queryKey: readonly string[];
  /** The endpoint of one object; writes go here. */
  path: string;
  fields: PackageField[] | ((current?: Item) => PackageField[]);
  columns: [string, (item: Item) => ReactNode][];
  /** The list endpoint. For a child, the parent's list: the objects are inside the parent. */
  list: string;
  child?: { key: string; parentId: number };
  /** The list endpoint answers one settings object, and the objects are under this key; their parent has no id. */
  within?: string;
  /** A nested object the firewall wants together with a new one. */
  first?: { key: string; fields: PackageField[] };
  deleteMessage?: string;
  onChanged: () => void;
}

/** A list of package objects with add, edit and delete. */
export function ObjectSection({ fields, path, list, child, within, first, queryKey, ...props }: ObjectSectionProps) {
  const fieldsFor = (draft: Draft): PackageField[] => {
    const own = typeof fields === 'function' ? fields(draft.id === undefined ? undefined : (draft as Item)) : fields;
    if (!first || draft.id !== undefined) return own;
    return [...own, ...first.fields.map((f): PackageField => ({
      ...f, key: PREFIX + f.key, show: f.show && ((v) => f.show!(unprefixed(v))),
    }))];
  };
  const valuesOf = (draft: Draft) => draft.$values ?? toValues(fieldsFor(draft), draft);

  return (
    <ListSection<Item, Draft>
      {...props}
      queryKey={[...queryKey, list, ...(child ? [child.key, String(child.parentId)] : []), ...(within ? [within] : [])]}
      fetch={async () => {
        if (within) return { data: ((await fetchObject(list))[within] ?? []) as Item[] };
        const { data } = await fetchList(list);
        if (!child) return { data };
        return { data: (data.find((p) => p.id === child.parentId)?.[child.key] ?? []) as Item[] };
      }}
      blank={{}}
      emptyMessage="Nothing configured."
      save={(draft, current) => {
        const values = valuesOf(draft);
        const all = fieldsFor(draft);
        const body = toBody(all.filter((f) => !f.key.startsWith(PREFIX)), values);
        if (first && !current) body[first.key] = [toBody(first.fields, unprefixed(values))];
        return saveItem(path, body, current, child?.parentId);
      }}
      remove={(item) => deleteItem(path, item, child?.parentId)}
      form={(draft, change) => (
        <SpecForm fields={fieldsFor(draft)} values={valuesOf(draft)} onChange={(next) => change('$values', next)} />
      )}
    />
  );
}
