import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Skeleton,
  Typography,
  alpha,
  type SxProps,
  type Theme,
} from '@mui/material';
import { StatusChip } from '@/components/shared/StatusChip';
import { fetchServices } from '@/api/modules/status';
import type { Service } from '@/api/modules/status';
import { serviceTarget } from './serviceRoutes';
import { sortServicesByAttention } from './serviceOrder';
import { bodySx, captionSx, chipCaptionSx } from './typeScale';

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

function serviceAriaLabel(svc: Service): string {
  return `${svc.name}, ${mapServiceStatus(svc.status)}, open ${serviceTarget(svc.name).label}`;
}

const focusRingSx: SxProps<Theme> = {
  '&.Mui-focusVisible, &:focus-visible': {
    outline: '2px solid',
    outlineColor: 'primary.main',
    outlineOffset: 2,
  },
};

/** Tonal tile look (same as `Tile`), tinted with the error color when the service is stopped. */
function tileSx(stopped: boolean): SxProps<Theme> {
  return [
    {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'stretch',
      gap: 0.5,
      width: '100%',
      minWidth: 0,
      p: 1.25,
      borderRadius: 1,
      border: '1px solid transparent',
      textAlign: 'left',
      bgcolor: 'action.hover',
      transition: 'background-color 0.15s ease, border-color 0.15s ease',
      '&:hover': { bgcolor: 'action.selected' },
    },
    stopped && ((theme: Theme) => ({
      bgcolor: alpha(theme.palette.error.main, 0.08),
      borderColor: alpha(theme.palette.error.main, 0.3),
      '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.14) },
    })),
    focusRingSx,
  ] as SxProps<Theme>;
}

interface ServicesSectionProps {
  config?: ServicesConfig;
}

export function ServicesSection({ config }: ServicesSectionProps) {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['services'],
    queryFn: fetchServices,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const layout = config?.layout ?? 'list';
  const showDescription = config?.showDescription ?? true;
  const showStatusIcon = config?.showStatusIcon ?? true;
  const compactMode = config?.compactMode ?? false;
  const openService = (svc: Service) => void navigate(serviceTarget(svc.name).path);
  const services = data ? sortServicesByAttention(data) : [];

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
        ) : services.length === 0 ? (
          <Typography sx={{ ...bodySx, color: 'text.secondary' }}>No services found.</Typography>
        ) : layout === 'grid' ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 1, ...chipCaptionSx }}>
            {services.map((svc: Service) => (
              <ButtonBase
                key={svc.id ?? svc.name}
                component="div"
                role="link"
                aria-label={serviceAriaLabel(svc)}
                onClick={() => openService(svc)}
                sx={tileSx(svc.status === 'stopped')}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {showStatusIcon && (
                    svc.status === 'running' ? (
                      <CheckCircleIcon color="success" fontSize="small" />
                    ) : (
                      <ErrorIcon color={svc.status === 'stopped' ? 'error' : 'disabled'} fontSize="small" />
                    )
                  )}
                  <Typography noWrap sx={{ ...bodySx, fontWeight: 500, flex: 1, minWidth: 0 }}>
                    {svc.name}
                  </Typography>
                  <StatusChip status={mapServiceStatus(svc.status)} />
                </Box>
                {showDescription && svc.description && (
                  <Typography sx={{ ...captionSx, color: 'text.secondary' }}>
                    {svc.description}
                  </Typography>
                )}
              </ButtonBase>
            ))}
          </Box>
        ) : (
          <List dense disablePadding sx={chipCaptionSx}>
            {services.map((svc: Service, index: number) => (
              <ListItemButton
                key={svc.id ?? svc.name}
                role="link"
                aria-label={serviceAriaLabel(svc)}
                onClick={() => openService(svc)}
                divider={index < services.length - 1}
                sx={[
                  {
                    transition: 'background-color 0.15s ease',
                    borderRadius: 1,
                    ...(compactMode ? { py: 0.25, px: 1 } : {}),
                  },
                  svc.status === 'stopped' && ((theme: Theme) => ({
                    bgcolor: alpha(theme.palette.error.main, 0.08),
                    '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.14) },
                  })),
                  focusRingSx,
                ] as SxProps<Theme>}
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
                    <Typography sx={{ ...bodySx, fontWeight: 500 }}>
                      {svc.name}
                    </Typography>
                  }
                  secondary={showDescription ? svc.description : undefined}
                  slotProps={{ secondary: { sx: captionSx } }}
                />
                <StatusChip status={mapServiceStatus(svc.status)} />
              </ListItemButton>
            ))}
          </List>
        )}
    </>
  );
}