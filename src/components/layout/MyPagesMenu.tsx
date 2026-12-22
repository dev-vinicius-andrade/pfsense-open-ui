import { useId, useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Divider, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { NewPageDialog } from '@/pages/custom/NewPageDialog';
import { isNavPathActive, useCustomPageNavItems } from './navModel';
import { NavIcon } from './NavIcon';

/** Props the trigger must spread onto its button so the menu is announced and anchored. */
export interface MyPagesTriggerProps {
  id: string;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  'aria-haspopup': 'menu';
  'aria-expanded': 'true' | undefined;
  'aria-controls': string | undefined;
}

interface MyPagesMenuProps {
  /** Renders the button that opens the menu; `active` is true on one of the user's pages. */
  renderTrigger: (props: MyPagesTriggerProps, active: boolean) => ReactNode;
  /** Open below the trigger (top bar) or above it (bottom dock). */
  placement: 'below' | 'above';
}

/**
 * "My Pages" as a menu, for navigation surfaces without room for a list (top bar, bottom dock):
 * the user's pages, then "New page". The caller draws the trigger in its own style.
 */
export function MyPagesMenu({ renderTrigger, placement }: MyPagesMenuProps) {
  const pages = useCustomPageNavItems();
  const { pathname } = useLocation();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const triggerId = useId();
  const menuId = useId();
  const open = Boolean(anchorEl);
  const close = () => setAnchorEl(null);
  const active = pages.some((page) => isNavPathActive(pathname, page.path, true));

  const above = placement === 'above';

  return (
    <>
      {renderTrigger(
        {
          id: triggerId,
          onClick: (event) => setAnchorEl(event.currentTarget),
          'aria-haspopup': 'menu',
          'aria-expanded': open ? 'true' : undefined,
          'aria-controls': open ? menuId : undefined,
        },
        active,
      )}
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={open}
        onClose={close}
        anchorOrigin={{ vertical: above ? 'top' : 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: above ? 'bottom' : 'top', horizontal: 'left' }}
        slotProps={{ list: { 'aria-labelledby': triggerId, dense: true } }}
      >
        {pages.map((page) => {
          const current = isNavPathActive(pathname, page.path, true);
          return (
            <MenuItem
              key={page.id}
              component={RouterLink}
              to={page.path}
              selected={current}
              aria-current={current ? 'page' : undefined}
              onClick={close}
            >
              <ListItemIcon>
                <NavIcon iconKey={page.iconKey} fontSize="small" />
              </ListItemIcon>
              <ListItemText>{page.label}</ListItemText>
            </MenuItem>
          );
        })}
        {pages.length === 0 && (
          <MenuItem disabled>
            <ListItemText>No pages yet</ListItemText>
          </MenuItem>
        )}
        <Divider />
        <MenuItem
          onClick={() => {
            close();
            setDialogOpen(true);
          }}
        >
          <ListItemIcon>
            <AddIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>New page</ListItemText>
        </MenuItem>
      </Menu>
      <NewPageDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSaved={() => setDialogOpen(false)} />
    </>
  );
}
