import { customPageSchema, type CustomPage } from '@/config/schema';
import { ICON_REGISTRY } from '@/components/layout/iconRegistry';

export interface CustomPageDraft {
  id: string;
  title: string;
  icon: string;
}

export type CustomPageErrors = Partial<Record<keyof CustomPageDraft, string>>;

export type CustomPageValidation =
  | { ok: true; page: CustomPage }
  | { ok: false; errors: CustomPageErrors };

export const ID_REQUIRED_MESSAGE = 'Id is required.';
export const ID_FORMAT_MESSAGE =
  'Use up to 48 lowercase letters, digits, "-" or "_", starting with a letter or digit.';
export const DUPLICATE_ID_MESSAGE = 'A page with this id already exists.';
export const TITLE_REQUIRED_MESSAGE = 'Title is required.';
export const TITLE_LENGTH_MESSAGE = 'Title must be 64 characters or fewer.';
export const ICON_MESSAGE = 'Pick an icon from the list.';

const ICON_NAMES = Object.keys(ICON_REGISTRY);

function idError(id: string, takenIds: readonly string[]): string | undefined {
  if (id === '') return ID_REQUIRED_MESSAGE;
  if (!customPageSchema.shape.id.safeParse(id).success) return ID_FORMAT_MESSAGE;
  if (takenIds.includes(id)) return DUPLICATE_ID_MESSAGE;
  return undefined;
}

function titleError(title: string): string | undefined {
  if (title === '') return TITLE_REQUIRED_MESSAGE;
  if (!customPageSchema.shape.title.safeParse(title).success) return TITLE_LENGTH_MESSAGE;
  return undefined;
}

function iconError(icon: string): string | undefined {
  return ICON_NAMES.includes(icon) ? undefined : ICON_MESSAGE;
}

/**
 * Validates a page draft against customPageSchema and the ids already in use.
 * When renaming, `takenIds` must exclude the page being edited.
 */
export function validateCustomPage(
  draft: CustomPageDraft,
  takenIds: readonly string[],
): CustomPageValidation {
  const page: CustomPage = { id: draft.id.trim(), title: draft.title.trim(), icon: draft.icon };
  const errors: CustomPageErrors = {
    id: idError(page.id, takenIds),
    title: titleError(page.title),
    icon: iconError(page.icon),
  };
  const isValid = Object.values(errors).every((message) => message === undefined);
  return isValid ? { ok: true, page } : { ok: false, errors };
}
