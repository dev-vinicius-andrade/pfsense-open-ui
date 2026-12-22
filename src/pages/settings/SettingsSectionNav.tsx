import type { KeyboardEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  List,
  ListItemButton,
  ListItemText,
  ListSubheader,
  MenuItem,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { SETTINGS_SECTION_GROUPS, type SettingsSectionId, isSettingsSectionId } from './settingsSections';

interface SettingsSectionNavProps {
  activeSection: SettingsSectionId;
  /** Used by the small-screen picker; the list itself navigates through links to `?tab=<id>`. */
  onSelect: (id: SettingsSectionId) => void;
}

const NAV_LABEL = 'UI Preferences sections';
const SECTION_ATTR = 'data-settings-section';

/** Arrow keys, Home and End move focus between the section links; Enter follows the focused one. */
function handleListKeyDown(event: KeyboardEvent<HTMLElement>) {
  const links = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(`[${SECTION_ATTR}]`));
  const index = links.indexOf(document.activeElement as HTMLElement);
  if (index < 0 || links.length === 0) return;
  let next: number;
  switch (event.key) {
    case 'ArrowDown':
      next = (index + 1) % links.length;
      break;
    case 'ArrowUp':
      next = (index - 1 + links.length) % links.length;
      break;
    case 'Home':
      next = 0;
      break;
    case 'End':
      next = links.length - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  links[next].focus();
}

/**
 * Section navigation of UI Preferences: a grouped vertical list on md+ screens, a grouped
 * dropdown on small screens. The active section is the `?tab=` URL param.
 */
export function SettingsSectionNav({ activeSection, onSelect }: SettingsSectionNavProps) {
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down('md'));

  if (isSmall) {
    return (
      <TextField
        select
        fullWidth
        size="small"
        label="Section"
        value={activeSection}
        onChange={(e) => {
          if (isSettingsSectionId(e.target.value)) onSelect(e.target.value);
        }}
        slotProps={{ htmlInput: { 'aria-label': NAV_LABEL } }}
      >
        {SETTINGS_SECTION_GROUPS.flatMap((group) => [
          <ListSubheader key={`group-${group.id}`}>{group.label}</ListSubheader>,
          ...group.sections.map((section) => (
            <MenuItem key={section.id} value={section.id} sx={{ pl: 3 }}>
              {section.label}
            </MenuItem>
          )),
        ])}
      </TextField>
    );
  }

  return (
    <Box component="nav" aria-label={NAV_LABEL} onKeyDown={handleListKeyDown}>
      {SETTINGS_SECTION_GROUPS.map((group) => {
        const headingId = `settings-section-group-${group.id}`;
        return (
          <List
            key={group.id}
            dense
            aria-labelledby={headingId}
            subheader={
              <ListSubheader
                id={headingId}
                disableSticky
                sx={{ bgcolor: 'transparent', lineHeight: '32px', px: 1.5 }}
              >
                {group.label}
              </ListSubheader>
            }
            sx={{ py: 0, mb: 1 }}
          >
            {group.sections.map((section) => {
              const isActive = section.id === activeSection;
              return (
                <ListItemButton
                  key={section.id}
                  component={RouterLink}
                  to={{ search: `?tab=${section.id}` }}
                  replace
                  selected={isActive}
                  aria-current={isActive ? 'page' : undefined}
                  {...{ [SECTION_ATTR]: section.id }}
                  sx={{ borderRadius: 1, px: 1.5 }}
                >
                  <ListItemText primary={section.label} />
                </ListItemButton>
              );
            })}
          </List>
        );
      })}
    </Box>
  );
}
