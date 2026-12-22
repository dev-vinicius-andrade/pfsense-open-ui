import { useQuery } from '@tanstack/react-query';
import {
  Box,
  LinearProgress,
  Skeleton,
  Typography,
} from '@mui/material';
import { Tile } from './Tile';
import { bodySx, captionSx, labelSx } from './typeScale';
import { fetchSystemVersion, fetchStateTableSize } from '@/api/modules/status';

const REFRESH_INTERVAL_MS = 30_000;

export interface VersionAndStatesConfig {
  showVersion: boolean;
  showPlatform: boolean;
  showBuildDate: boolean;
  showStateTable: boolean;
  stateTableStyle: 'bar' | 'text';
}

const DEFAULT_CONFIG: VersionAndStatesConfig = {
  showVersion: true,
  showPlatform: true,
  showBuildDate: true,
  showStateTable: true,
  stateTableStyle: 'bar',
};

interface VersionAndStatesSectionProps {
  config?: Partial<VersionAndStatesConfig>;
}

export function VersionAndStatesSection({ config: configProp }: VersionAndStatesSectionProps) {
  const config: VersionAndStatesConfig = { ...DEFAULT_CONFIG, ...configProp };

  const versionQuery = useQuery({
    queryKey: ['system-version'],
    queryFn: fetchSystemVersion,
    staleTime: 300_000,
    enabled: config.showVersion,
  });

  const stateQuery = useQuery({
    queryKey: ['state-table-size'],
    queryFn: fetchStateTableSize,
    refetchInterval: REFRESH_INTERVAL_MS,
    enabled: config.showStateTable,
  });

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 1 }}>
      {config.showVersion && (
        <Tile>
              <Typography sx={{ ...labelSx, mb: 0.5 }}>
                System Version
              </Typography>
              {versionQuery.isLoading ? (
                <Skeleton variant="text" width="80%" />
              ) : versionQuery.isError ? (
                <Typography sx={{ ...bodySx, color: 'error.main' }}>Failed to load version info.</Typography>
              ) : (
                <>
                  <Typography sx={{ ...bodySx, fontWeight: 600, mb: 0.25 }}>
                    pfSense CE {versionQuery.data?.version}
                  </Typography>
                  {config.showPlatform && (
                    <Typography sx={{ ...captionSx, color: 'text.secondary', display: 'block' }}>
                      Platform: {versionQuery.data?.platform}
                    </Typography>
                  )}
                  {config.showBuildDate && (
                    <Typography sx={{ ...captionSx, color: 'text.secondary', display: 'block' }}>
                      Built: {versionQuery.data?.build_date}
                    </Typography>
                  )}
                </>
              )}
            </Tile>
      )}
      {config.showStateTable && (
        <Tile>
              <Typography sx={{ ...labelSx, mb: 0.5 }}>
                State Table
              </Typography>
              {stateQuery.isLoading ? (
                <Skeleton variant="rectangular" height={40} />
              ) : stateQuery.isError ? (
                <Typography sx={{ ...bodySx, color: 'error.main' }}>Failed to load state table info.</Typography>
              ) : (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography sx={{ ...bodySx, fontVariantNumeric: 'tabular-nums' }}>
                      {(stateQuery.data?.count ?? 0).toLocaleString()} / {(stateQuery.data?.max ?? 0).toLocaleString()} entries
                    </Typography>
                    <Typography sx={{ ...bodySx, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                      {(stateQuery.data?.usage_percent ?? 0).toFixed(1)}%
                    </Typography>
                  </Box>
                  {config.stateTableStyle === 'bar' && (
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, stateQuery.data?.usage_percent ?? 0)}
                      color={stateQuery.data && stateQuery.data.usage_percent >= 80 ? 'error' : 'primary'}
                      sx={{ height: 8, borderRadius: 1 }}
                    />
                  )}
                </>
              )}
            </Tile>
      )}
    </Box>
  );
}