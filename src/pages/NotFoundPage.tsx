import { isRouteErrorResponse, Link as RouterLink, useRouteError } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';

/**
 * In-app fallback for unknown routes (catch-all) and errors thrown while
 * rendering a route (errorElement). Replaces React Router's developer screen.
 */
export function NotFoundPage() {
  const error = useRouteError();
  const isNotFound = !error || (isRouteErrorResponse(error) && error.status === 404);

  return (
    <Box
      role="alert"
      sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, py: 10, px: 2, textAlign: 'center' }}
    >
      <Typography variant="h4" component="h1">
        {isNotFound ? 'Page not found' : 'Something went wrong'}
      </Typography>
      <Typography color="text.secondary">
        {isNotFound
          ? 'This address does not match any page in pfSense UI.'
          : 'An unexpected error stopped this page from loading.'}
      </Typography>
      <Button component={RouterLink} to="/dashboard" variant="contained">
        Go to dashboard
      </Button>
    </Box>
  );
}
