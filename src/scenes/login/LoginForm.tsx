import { useState, type FormEvent } from 'react';
import { PlainLoginForm } from './PlainLogin';
import { ImageLoginForm } from './image/ImageLoginForm';
import { PubLoginForm } from './pub/PubLoginForm';
import { PurpleDoorLoginForm } from './purpleDoor/PurpleDoorLoginForm';
import { StarfieldLoginForm } from './starfield/StarfieldLoginForm';
import type { LoginFormProps, LoginFormSkinProps } from './types';

/**
 * The sign-in form: a real form with labelled fields, submit disabled until both are filled, an
 * error alert and a spinner while signing in. `variant` picks the look; the behaviour is the same.
 */
export function LoginForm({ variant = 'plain', accent, text, onSubmit, preview = false }: LoginFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (preview) return;
    setError(null);
    setLoading(true);

    try {
      await onSubmit(username, password);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Login failed. Please check your credentials.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const skin: LoginFormSkinProps = {
    text,
    accent,
    username,
    password,
    onUsernameChange: setUsername,
    onPasswordChange: setPassword,
    error,
    loading,
    canSubmit: !loading && username !== '' && password !== '',
    onSubmit: (event) => void handleSubmit(event),
    preview,
  };

  switch (variant) {
    case 'starfield':
      return <StarfieldLoginForm {...skin} />;
    case 'purple-door':
      return <PurpleDoorLoginForm {...skin} />;
    case 'pub':
      return <PubLoginForm {...skin} />;
    case 'image':
      return <ImageLoginForm {...skin} />;
    case 'plain':
      return <PlainLoginForm {...skin} />;
    default:
      return <ImageLoginForm {...skin} guarded />;
  }
}
