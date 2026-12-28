import { fetchHaSync, saveHaSync } from '@/api/modules/systemSettings';
import { haSyncFields } from './haSyncFields';
import { SettingsForm } from './SettingsForm';
import { useInterfaceOptions } from './useInterfaceOptions';

export function HaSyncSection({ showHelp }: { showHelp: boolean }) {
  const interfaces = useInterfaceOptions();
  return (
    <SettingsForm
      id="hasync"
      fields={haSyncFields(interfaces)}
      showHelp={showHelp}
      load={fetchHaSync}
      save={async (changes) => { await saveHaSync(changes); }}
    />
  );
}
