import type { FormEvent, ReactNode } from 'react';
import type { SceneId } from '@/config/schema';
import type { LoginText } from '@/scenes/loginText';

/** How the sign-in form is drawn: `plain` is the stock card, the others match their scene. */
export type LoginFormVariant = 'plain' | SceneId;

export interface LoginSceneProps {
  /** Scene to draw; undefined draws the plain page. */
  scene: SceneId | undefined;
  /** Text rolling up the starfield scene; blank or undefined uses the default crawl. */
  crawl?: string;
  /** The sign-in form block, placed where the scene wants it. */
  children: ReactNode;
}

export interface LoginFormProps {
  variant?: LoginFormVariant;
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
