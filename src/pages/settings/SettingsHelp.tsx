import { useEffect, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';

/** localStorage key holding `expanded` or `collapsed`; absent on the first visit. */
export const SETTINGS_HELP_KEY = 'pfsense-ui-preferences-help';

type HelpState = 'expanded' | 'collapsed';

function readHelpState(): HelpState | null {
  try {
    const value = localStorage.getItem(SETTINGS_HELP_KEY);
    return value === 'expanded' || value === 'collapsed' ? value : null;
  } catch {
    return null;
  }
}

function writeHelpState(state: HelpState): void {
  try {
    localStorage.setItem(SETTINGS_HELP_KEY, state);
  } catch {
    // Storage may be unavailable (private mode); the block still toggles for this visit.
  }
}

/**
 * "How your settings work": how config.toml, the user's saved overrides and per-page layouts
 * relate. Open on the first visit, collapsed on later ones; an explicit toggle is remembered.
 */
export function SettingsHelp() {
  const [stored] = useState(readHelpState);
  const [expanded, setExpanded] = useState(stored !== 'collapsed');

  // After the first visit the block starts collapsed, unless the user chose to keep it open.
  useEffect(() => {
    if (stored === null) writeHelpState('collapsed');
  }, [stored]);

  const handleChange = (_: unknown, next: boolean) => {
    setExpanded(next);
    writeHelpState(next ? 'expanded' : 'collapsed');
  };

  return (
    <Accordion
      expanded={expanded}
      onChange={handleChange}
      disableGutters
      variant="outlined"
      sx={{ mb: 2, '&::before': { display: 'none' } }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        aria-controls="settings-help-content"
        id="settings-help-header"
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <HelpOutlineIcon fontSize="small" color="action" />
          <Typography variant="subtitle2" component="h2">How your settings work</Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails id="settings-help-content" sx={{ pt: 0 }}>
        <Box component="ul" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.5 }, typography: 'body2', color: 'text.secondary' }}>
          <li>
            <strong>config.toml</strong> is set by your administrator and is the base for everything here.
          </li>
          <li>Your changes are saved in this browser as overrides, and they win over config.toml.</li>
          <li>Anything you never changed keeps following config.toml, so the administrator&apos;s updates still reach you.</li>
          <li>Reset returns a setting to the administrator&apos;s value.</li>
          <li>
            Layouts are saved per page in this browser. Views, Layout Packs and the Gallery can export and import them.
          </li>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
