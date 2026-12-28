import type { QueryClient } from '@tanstack/react-query';
import type { InterfaceTypePath, TypeState } from '@/api/modules/interfaceTypes';

/** A write answers the new state. The device lists and the pending-changes banner follow it. */
export async function refreshInterfaceType(client: QueryClient, path: InterfaceTypePath, state: TypeState) {
  client.setQueryData(['openui', path], state);
  void client.invalidateQueries({ queryKey: ['available-interfaces'] });
  await client.invalidateQueries({ queryKey: ['interfaces'] });
}
