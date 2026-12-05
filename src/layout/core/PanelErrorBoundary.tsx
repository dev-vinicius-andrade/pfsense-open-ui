import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Alert } from '@mui/material';

interface PanelErrorBoundaryProps {
  fallbackMessage: string;
  children: ReactNode;
}

interface PanelErrorBoundaryState {
  error: Error | null;
}

/** Contains a failing child panel so the surrounding tab container keeps working. */
export class PanelErrorBoundary extends Component<PanelErrorBoundaryProps, PanelErrorBoundaryState> {
  state: PanelErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): PanelErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Tab container child panel failed to render', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) return <Alert severity="error">{this.props.fallbackMessage}</Alert>;
    return this.props.children;
  }
}
