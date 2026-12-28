import { Box, Button } from '@mui/material';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { LayoutBuilder } from '@/layout/LayoutBuilder';

// Side-effect import: registers monitoring panels on module load
import './panels';

export function MonitoringPage() {
  return (
    <Box>
      <PageHeader title="Real-Time Monitoring" />
      <Button component={Link} to="/monitoring/status" variant="outlined" size="small" sx={{ mb: 2 }}>
        Service and VPN status
      </Button>
      <LayoutBuilder pageId="monitoring" />
    </Box>
  );
}