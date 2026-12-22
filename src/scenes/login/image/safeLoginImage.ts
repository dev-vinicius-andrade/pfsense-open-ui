import { loginImageSchema } from '@/config/schema';

/** The picture when it passes `loginImageSchema` (the same check as saved settings), otherwise undefined. */
export function safeLoginImage(image: string | undefined): string | undefined {
  if (!image) return undefined;
  return loginImageSchema.safeParse(image).success ? image : undefined;
}
