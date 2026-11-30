import { Box } from '@mui/material';
import { IpsecTab } from '../IpsecTab';
import { useVpnContext } from '../VpnContext';

interface IpsecPanelProps {
  panelId: string;
}

export function IpsecPanel({ panelId }: IpsecPanelProps) {
  const { activeTab } = useVpnContext();

  if (activeTab !== 'ipsec') {
    return <Box data-panel-id={panelId} sx={{ display: 'none' }} />;
  }

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <IpsecTab />
    </Box>
  );
}