/**
 * Shared validation for custom dashboard widgets (spec Task 3.2).
 * Used by the Widget Builder (WidgetBuilderTab) and any other save path.
 */

export const TEMPLATE_MAX_SIZE = 10240; // 10KB

/** Forbidden code patterns in template widgets, with user-facing messages. */
const FORBIDDEN_TEMPLATE_PATTERNS: { pattern: RegExp; message: string }[] = [
  { pattern: /\beval\s*\(/, message: 'Template must not use eval()' },
  { pattern: /\bdocument\.write\s*\(/, message: 'Template must not use document.write()' },
  { pattern: /<script[^>]+src\s*=/i, message: 'Template must not load external scripts (<script src=...>)' },
];

/** Returns true if the template content passes size and forbidden-pattern checks. */
export function validateTemplateContent(template: string): string[] {
  const errors: string[] = [];
  if (template.length > TEMPLATE_MAX_SIZE) {
    errors.push(`Template must be at most ${TEMPLATE_MAX_SIZE} characters (10KB)`);
  }
  for (const { pattern, message } of FORBIDDEN_TEMPLATE_PATTERNS) {
    if (pattern.test(template)) {
      errors.push(message);
    }
  }
  return errors;
}

/**
 * Returns an error message when `title` duplicates an existing widget title
 * (case-insensitive), ignoring the widget being edited; null when unique.
 */
export function validateDuplicateTitle(
  title: string,
  existingTitles: string[],
  excludeId?: string,
): string | null {
  const normalized = title.trim().toLowerCase();
  if (!normalized) return null;
  const duplicate = existingTitles.some(
    (t) => t !== excludeId && t.trim().toLowerCase() === normalized,
  );
  return duplicate ? 'A widget with this title already exists' : null;
}
