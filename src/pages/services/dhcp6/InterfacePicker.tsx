import { Tab, Tabs } from '@mui/material';

export function InterfacePicker({ items, value, onChange }: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Tabs value={value} onChange={(_, id: string) => onChange(id)} variant="scrollable" sx={{ borderBottom: 1, borderColor: 'divider' }}>
      {items.map((item) => <Tab key={item.id} value={item.id} label={item.label} />)}
    </Tabs>
  );
}
