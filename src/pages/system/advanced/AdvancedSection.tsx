import type { ReactNode } from 'react';
import { advanced, type AdvancedPageName, type AdvancedResult } from '@/api/modules/systemSettings';
import type { Field } from './fields';
import { SettingsForm, type Saved } from './SettingsForm';

function describeSave({ restarting, reboot_required }: AdvancedResult): Saved {
  if (restarting) return { severity: 'warning', notice: 'Saved. The web GUI is restarting; reload this page in a few seconds.' };
  if (reboot_required) return { severity: 'warning', notice: 'Saved. Restart the firewall for every change to take effect.' };
  return { notice: 'Saved.' };
}

interface Props {
  page: AdvancedPageName;
  fields: Field[];
  showHelp: boolean;
  children?: ReactNode;
}

/** One System > Advanced page saved through `companion/`. */
export function AdvancedSection({ page, fields, showHelp, children }: Props) {
  return (
    <>
      {children}
      <SettingsForm
        id={page}
        companion
        fields={fields}
        showHelp={showHelp}
        load={async () => (await advanced(page)).values}
        save={async (changes) => describeSave(await advanced(page, changes))}
      />
    </>
  );
}
