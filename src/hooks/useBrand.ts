import { useEffect } from 'react';
import { useConfigStore } from '@/stores/configStore';
import { resolveBrandName } from '@/scenes/loginText';

/** The app name from `[brand] name`, or "pfSense UI" when it is unset. */
export function useBrandName(): string {
  return resolveBrandName(useConfigStore((s) => s.config.brand?.name));
}

/** Keeps the browser tab title on the app name. Mount once, near the root. */
export function useBrandDocumentTitle(): void {
  const name = useBrandName();
  useEffect(() => {
    document.title = name;
  }, [name]);
}
