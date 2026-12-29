import { useRef, useEffect } from 'react';
import { Box } from '@mui/material';
import { useTerminal } from './useTerminal';

export function Terminal() {
  const containerRef = useRef<HTMLDivElement>(null);
  // No check here: sign-in does not say which privileges the account has. pfSense refuses the command itself.

  const { clearHistory } = useTerminal({
    containerRef,
    enabled: true,
  });

  // Clear history on unmount (logout scenario handled by auth store listener elsewhere)
  useEffect(() => {
    return () => {
      clearHistory();
    };
  }, [clearHistory]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box
        sx={{
          px: 2,
          py: 0.5,
          bgcolor: 'warning.dark',
          color: 'warning.contrastText',
          fontSize: '0.75rem',
          fontWeight: 600,
          textAlign: 'center',
        }}
      >
        All commands are logged and audited.
      </Box>
      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          minHeight: 300,
          p: 1,
          bgcolor: 'background.default',
          '& .xterm': { height: '100%' },
          '& .xterm-viewport': { overflowY: 'auto !important' },
        }}
        role="application"
        aria-label="Interactive terminal"
      />
    </Box>
  );
}