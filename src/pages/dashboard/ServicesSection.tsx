import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Skeleton,
  Typography,
} from '@mui/material';
import { Tile } from './Tile';
import { StatusChip } from '@/components/shared/StatusChip';
import { fetchServices } from '@/api/modules/status';
import type { Service } from '@/api/modules/status';

const REFRESH_INTERVAL_MS = 30_000;

export interface ServicesConfig {
  layout: 'list' | 'grid';
  showDescription: boolean;
  showStatusIcon: boolean;
  compactMode: boolean;
}

function CheckCircleIcon({ fontSize }: { color?: 'success'; fontSize: 'small' }) {
  const size = fontSize === 'small' ? 20 : 24;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.3" />
      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ErrorIcon({ fontSize }: { color?: 'error' | 'disabled'; fontSize: 'small' }) {
  const size = fontSize === 'small' ? 20 : 24;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.3" />
      <path d="M15 9l-6 6M9 9l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function mapServiceStatus(status: Service['status']): 'online' | 'offline' | 'unknown' {
  if (status === 'running') return 'online';
  if (status === 'stopped') return 'offline';
  return 'unknown';
}

interface ServicesSectionProps {
  config?: ServicesConfig;
}

export function ServicesSection({ config }: ServicesSectionProps) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['services'],
    queryFn: fetchServices,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const layout = config?.layout ?? 'list';
  const showDescription = config?.showDescription ?? true;
  const showStatusIcon = config?.showStatusIcon ?? true;
  const compactMode = config?.compactMode ?? false;

  if (isError) {
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
        Failed to load services.
      </Alert>
    );
  }

  return (
    <>
        {isLoading ? (
          <Skeleton variant="rectangular" height={80} />
        ) : !data || data.length === 0 ? (
          <Typography color="text.secondary">No services found.</Typography>
        ) : layout === 'grid' ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 1 }}>
            {data.map((svc: Service) => (
              <Tile key={svc.id ?? svc.name} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {showStatusIcon && (
                    svc.status === 'running' ? (
                      <CheckCircleIcon color="success" fontSize="small" />
                    ) : (
                      <ErrorIcon color={svc.status === 'stopped' ? 'error' : 'disabled'} fontSize="small" />
                    )
                  )}
                  <Typography noWrap sx={{ fontWeight: 500, flex: 1, minWidth: 0 }}>
                    {svc.name}
                  </Typography>
                  <StatusChip status={mapServiceStatus(svc.status)} />
                </Box>
                {showDescription && svc.description && (
                  <Typography variant="caption" color="text.secondary">
                    {svc.description}
                  </Typography>
                )}
              </Tile>
            ))}
          </Box>
        ) : (
          <List dense disablePadding>
            {data.map((svc: Service, index: number) => (
              <ListItem
                key={svc.id ?? svc.name}
                divider={index < data.length - 1}
                sx={{
                  '&:hover': { bgcolor: 'action.hover' },
                  transition: 'background-color 0.15s ease',
                  borderRadius: 1,
                  ...(compactMode ? { py: 0.25, px: 1 } : {}),
                }}
              >
                {showStatusIcon && (
                  <ListItemIcon sx={{ minWidth: compactMode ? 28 : 36 }}>
                    {svc.status === 'running' ? (
                      <CheckCircleIcon color="success" fontSize="small" />
                    ) : (
                      <ErrorIcon color={svc.status === 'stopped' ? 'error' : 'disabled'} fontSize="small" />
                    )}
                  </ListItemIcon>
                )}
                <ListItemText
                  primary={
                    <Typography
                      variant={compactMode ? 'body2' : 'body1'}
                      sx={{ fontWeight: 500 }}
                    >
                      {svc.name}
                    </Typography>
                  }
                  secondary={showDescription ? svc.description : undefined}
                />
                <StatusChip status={mapServiceStatus(svc.status)} />
              </ListItem>
            ))}
          </List>
        )}
    </>
  );
}