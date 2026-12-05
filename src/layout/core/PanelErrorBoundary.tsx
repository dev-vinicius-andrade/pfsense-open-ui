import React from 'react';
import { Alert, AlertTitle, Box } from '@mui/material';

interface Props {
  panelRef: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Catches render errors in a child panel so one broken tab does not
 * crash the entire TabContainerPanel.
 */
export class PanelErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[TabContainer] Panel "${this.props.panelRef}" crashed:`, error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ p: 2 }}>
          <Alert severity="error" variant="outlined">
            <AlertTitle>Panel failed to render</AlertTitle>
            The panel <code>{this.props.panelRef}</code> encountered an error.
            {this.state.error && (
              <Box component="pre" sx={{ mt: 1, fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                {this.state.error.message}
              </Box>
            )}
          </Alert>
        </Box>
      );
    }
    return this.props.children;
  }
}