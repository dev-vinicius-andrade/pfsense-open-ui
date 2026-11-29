import { Box, Tab, Tabs } from '@mui/material';
import { useNatContext, type NatTab } from '../NatContext';

interface NatTabsPanelProps {
  panelId: string;
}

const TABS: { key: NatTab; label: string }[] = [
  { key: 'port-forward', label: 'Port Forwarding' },
  { key: 'outbound', label: 'Outbound NAT' },
  { key: 'one-to-one', label: '1:1 NAT' },
];

export function NatTabsPanel({ panelId }: NatTabsPanelProps) {
  const { activeTab, setActiveTab } = useNatContext();

  const handleChange = (_: React.SyntheticEvent, newValue: NatTab) => {
    setActiveTab(newValue);
  };

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <Tabs
        value={activeTab}
        onChange={handleChange}
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        {TABS.map((tab) => (
          <Tab key={tab.key} label={tab.label} value={tab.key} />
        ))}
      </Tabs>
    </Box>
  );
}