/** Endpoints of our own (`companion/`), which install.sh adds to the REST API package. */
import { isMissingEndpoint } from './modules/backup';

export { isMissingEndpoint };

export const MISSING_COMPANION =
  'This firewall does not have the endpoint this needs. Run the pfSense Open UI installer again: an older version, or a pfSense upgrade, leaves it out.';

/** Runs a call to one of our endpoints and says plainly when the endpoint is not there. */
export async function companion<T>(call: Promise<T>): Promise<T> {
  try {
    return await call;
  } catch (error) {
    // The endpoints answer 404 for an unknown object too, with an id of their own.
    const id = (error as { response?: { data?: { response_id?: string } } }).response?.data?.response_id;
    if (isMissingEndpoint(error) && !id?.startsWith('PFOPENUI')) throw new Error(MISSING_COMPANION);
    throw error;
  }
}
