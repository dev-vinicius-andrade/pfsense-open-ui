import { Breadcrumbs as MuiBreadcrumbs, Link, Typography } from '@mui/material';
import { Link as RouterLink, useMatches } from 'react-router-dom';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useConfigStore } from '@/stores/configStore';
import type { CustomPage } from '@/config/schema';
import { buildBreadcrumbs } from './breadcrumbTrail';

const EMPTY_PAGES: CustomPage[] = [];

export function Breadcrumbs() {
  const matches = useMatches();
  const customPages = useConfigStore((state) => state.config.customPages ?? EMPTY_PAGES);

  const crumbs = buildBreadcrumbs(matches, customPages);

  if (crumbs.length <= 1) {
    return null;
  }

  return (
    <MuiBreadcrumbs
      separator={<ChevronRightIcon sx={{ fontSize: 14, opacity: 0.5 }} />}
      aria-label="breadcrumb"
      sx={{ mb: 2 }}
    >
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1;

        if (isLast) {
          return (
            <Typography
              key={crumb.key}
              variant="body2"
              color="text.secondary"
            >
              {crumb.label}
            </Typography>
          );
        }

        if (crumb.to === undefined) {
          return (
            <Typography
              key={crumb.key}
              color="text.secondary"
              sx={{ opacity: 0.7, fontSize: '0.8rem' }}
            >
              {crumb.label}
            </Typography>
          );
        }

        return (
          <Link
            key={crumb.key}
            component={RouterLink}
            to={crumb.to}
            underline="hover"
            color="text.secondary"
            sx={{ opacity: 0.7, fontSize: '0.8rem' }}
          >
            {crumb.label}
          </Link>
        );
      })}
    </MuiBreadcrumbs>
  );
}
