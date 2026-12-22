import { createElement } from 'react';
import type { SvgIconProps } from '@mui/material';
import { navIconComponent } from './navModel';

/** Renders a nav entry's icon by key (dashboard icon when the key is unknown). */
export function NavIcon({ iconKey, ...props }: { iconKey: string } & SvgIconProps) {
  return createElement(navIconComponent(iconKey), props);
}
