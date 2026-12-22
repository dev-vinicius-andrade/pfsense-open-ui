import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { useConfigStore } from '@/stores/configStore';
import { resolveLoginText } from '@/scenes/loginText';
import { LoginScene } from '@/scenes/login/LoginScene';
import { LoginForm } from '@/scenes/login/LoginForm';

/**
 * Sign-in screen. Its scene and text come from `[login]` and `[brand]` (config.toml, packs or
 * UI Preferences); with none set it is the stock card in the app theme.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const loginConfig = useConfigStore((s) => s.config.login);
  const brandName = useConfigStore((s) => s.config.brand?.name);
  const text = resolveLoginText(loginConfig, brandName);
  const scene = loginConfig?.scene;

  const handleLogin = async (username: string, password: string) => {
    await login(username, password);
    void navigate('/dashboard', { replace: true });
  };

  return (
    <LoginScene scene={scene} accent={loginConfig?.accent} image={loginConfig?.image} crawl={text.crawl}>
      <LoginForm variant={scene ?? 'plain'} accent={loginConfig?.accent} text={text} onSubmit={handleLogin} />
    </LoginScene>
  );
}
