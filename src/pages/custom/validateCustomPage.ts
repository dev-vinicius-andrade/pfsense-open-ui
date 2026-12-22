import { customPageSchema, type CustomPageParent } from '@/config/schema';
import { ICON_REGISTRY } from '@/components/layout/iconRegistry';
import { validateSlug } from './customPageRoutes';

export interface CustomPageDraft {
  title: string;
  slug: string;
  icon: string;
  /** '' = top level. */
  parent: CustomPageParent | '';
}

export type CustomPageErrors = Partial<Record<keyof CustomPageDraft, string>>;

/** A validated draft: everything but the id, which the caller assigns (create) or keeps (edit). */
export interface ValidCustomPage {
  title: string;
  slug: string;
  icon: string;
  parent?: CustomPageParent;
}

export type CustomPageValidation =
  | { ok: true; page: ValidCustomPage }
  | { ok: false; errors: CustomPageErrors };

export const TITLE_REQUIRED_MESSAGE = 'Title is required.';
export const TITLE_LENGTH_MESSAGE = 'Title must be 64 characters or fewer.';
export const ICON_MESSAGE = 'Pick an icon from the list.';

const ICON_NAMES = Object.keys(ICON_REGISTRY);

function titleError(title: string): string | undefined {
  if (title === '') return TITLE_REQUIRED_MESSAGE;
  if (!customPageSchema.shape.title.safeParse(title).success) return TITLE_LENGTH_MESSAGE;
  return undefined;
}

function iconError(icon: string): string | undefined {
  return ICON_NAMES.includes(icon) ? undefined : ICON_MESSAGE;
}

/**
 * Validates a page draft. `takenSlugs` are the effective slugs of the other pages (exclude the
 * page being edited); `currentSlug` is the edited page's slug, which may always be kept.
 */
export function validateCustomPage(
  draft: CustomPageDraft,
  takenSlugs: readonly string[],
  currentSlug?: string,
): CustomPageValidation {
  const page: ValidCustomPage = {
    title: draft.title.trim(),
    slug: draft.slug.trim(),
    icon: draft.icon,
    ...(draft.parent ? { parent: draft.parent } : {}),
  };
  const errors: CustomPageErrors = {
    title: titleError(page.title),
    slug: validateSlug(page.slug, takenSlugs, currentSlug),
    icon: iconError(page.icon),
  };
  const isValid = Object.values(errors).every((message) => message === undefined);
  return isValid ? { ok: true, page } : { ok: false, errors };
}
