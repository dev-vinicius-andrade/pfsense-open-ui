import { useState, type ReactNode } from 'react';
import { Box, Tab, Tabs } from '@mui/material';

export interface PackageTab {
  id: string;
  label: string;
  hidden?: boolean;
  content: ReactNode;
}

export function PackageTabs({ tabs }: { tabs: PackageTab[] }) {
  const shown = tabs.filter((t) => !t.hidden);
  const [selected, setSelected] = useState(shown[0]?.id);
  const current = shown.find((t) => t.id === selected) ?? shown[0];
  if (!current) return null;
  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      <Tabs value={current.id} onChange={(_, id: string) => setSelected(id)} variant="scrollable" sx={{ mb: 2 }}>
        {shown.map((t) => <Tab key={t.id} value={t.id} label={t.label} />)}
      </Tabs>
      {current.content}
    </Box>
  );
}
