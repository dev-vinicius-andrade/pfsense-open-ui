import { Box } from '@mui/material';
import { IpsecTab } from '../IpsecTab';

interface IpsecPanelProps {
  panelId: string;
}

export function IpsecPanel({ panelId }: IpsecPanelProps) {
  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <IpsecTab />
    </Box>
  );
}