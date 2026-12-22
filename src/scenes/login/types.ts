import type { FormEvent, ReactNode } from 'react';
import type { CustomScene, LoginSceneId } from '@/config/schema';
import type { LoginText } from '@/scenes/loginText';

/** How the sign-in form is drawn: `plain` is the stock card, the others match their scene. */
export type LoginFormVariant = 'plain' | LoginSceneId;

export interface LoginSceneProps {
  /** Scene to draw; undefined draws the plain page. */
  scene: LoginSceneId | undefined;
  /** The user-defined scenes, for a `custom:<id>` scene. One that is not among them draws the plain page. */
  customScenes?: readonly CustomScene[];
  /** `#rrggbb` main colour of the scene (`login.accent`); undefined keeps the scene's own. */
  accent?: string;
  /** Picture for the `image` scene (`login.image`). */
  image?: string;
  /** Text rolling up the starfield scene; blank or undefined uses the default crawl. */
  crawl?: string;
  /** The sign-in form block, placed where the scene wants it. */
  children: ReactNode;
}

export interface LoginFormProps {
  variant?: LoginFormVariant;
  /** Same colour as the scene's `accent`. */
  accent?: string;
  text: LoginText;
  /** Called with the typed credentials; a rejected promise shows its message in the error alert. */
  onSubmit: (username: string, password: string) => Promise<void>;
  /**
   * A look-only copy (the settings preview): submitting does nothing, nothing takes focus and the
   * browser is not asked to fill in credentials.
   */
  preview?: boolean;
}

/** What each form look receives; the state lives in `LoginForm`. */
export interface LoginFormSkinProps {
  text: LoginText;
  accent?: string;
  username: string;
  password: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  error: string | null;
  loading: boolean;
  /** False until both fields are filled, and while signing in. */
  canSubmit: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  preview: boolean;
}
