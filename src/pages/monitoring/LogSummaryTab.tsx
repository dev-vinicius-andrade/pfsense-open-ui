import { useQuery } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import { fetchLogs } from '@/api/modules/monitoring';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import { summarizeFilterLog } from './logSummary';

export function LogSummaryTab({ entries, top }: { entries: number; top: number }) {
  const query = useQuery({
    queryKey: ['monitoring', 'log-summary', entries],
    queryFn: async () => (await fetchLogs('firewall', { limit: entries })).data,
  });
  return (
    <QueryBoundary query={query}>
      {(logs) => (
        <>
          <Typography variant="body2" sx={{ mb: 1 }}>Summary of the last {logs.length} firewall log entries.</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 2 }}>
            {summarizeFilterLog(logs.map((l) => l.message), top).map(({ title, rows }) => (
              <Box key={title}>
                <Typography variant="subtitle1">{title}</Typography>
                <SimpleTable dense empty="Nothing to count." rows={rows} columns={[['Value', (r) => r[0]], ['Entries', (r) => r[1]]]} />
              </Box>
            ))}
          </Box>
        </>
      )}
    </QueryBoundary>
  );
}
