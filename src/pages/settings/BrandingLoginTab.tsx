import { useState, type ReactNode } from 'react';
import {
  Box,
  Button,
  Dialog,
  Divider,
  Grid,
  TextField,
  Typography,
} from '@mui/material';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useConfigStore } from '@/stores/configStore';
import { loginSceneSchema, sceneSchema, type LoginConfig, type SceneId } from '@/config/schema';
import { AccentControl } from './AccentControl';
import { ImageControl } from './ImageControl';
import { SCENE_OPTIONS } from '@/scenes/scenes';
import { DEFAULT_BRAND_NAME, LOGIN_TEXT_DEFAULTS, resolveBrandName, resolveLoginText } from '@/scenes/loginText';
import { LoginScene } from '@/scenes/login/LoginScene';
import { LoginForm } from '@/scenes/login/LoginForm';
import { safeLoginImage } from '@/scenes/login/image/safeLoginImage';
import { SceneThumb } from '@/scenes/SceneThumb';
import { customSceneRef, knownLoginScene } from '@/scenes/resolveScene';
import { ScenePicker, TILE_WIDTH, type ScenePickerOption } from './ScenePicker';

const NO_SCENE = 'none';

type TextKey = 'title' | 'subtitle' | 'usernameLabel' | 'passwordLabel' | 'buttonLabel';
const TEXT_KEYS: readonly TextKey[] = ['title', 'subtitle', 'usernameLabel', 'passwordLabel', 'buttonLabel'];

/** Max lengths from loginSchema / brandSchema. */
const MAX = { name: 40, title: 60, subtitle: 120, label: 30, crawl: 500 } as const;

/** An empty field means "not set": the default applies again. */
const orUnset = (value: string): string | undefined => (value === '' ? undefined : value);

function GroupHeader({
  title,
  onReset,
  resetDisabled,
  children,
}: {
  title: string;
  onReset: () => void;
  resetDisabled: boolean;
  children?: ReactNode;
}) {
  return (
    <Box sx={{ mb: 2, maxWidth: 640 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="h6">{title}</Typography>
        <Button size="small" onClick={onReset} disabled={resetDisabled} aria-label={`Reset to default: ${title}`}>
          Reset to default
        </Button>
      </Box>
      {children && (
        <Typography variant="body2" color="text.secondary">
          {children}
        </Typography>
      )}
    </Box>
  );
}

const noSignIn = async () => {};

/** The sign-in screen as it is configured now, full screen, with a form that does not sign in. */
function LoginPreviewDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const login = useConfigStore((s) => s.config.login);
  const brandName = useConfigStore((s) => s.config.brand?.name);
  const customScenes = useConfigStore((s) => s.config.scenes);
  const text = resolveLoginText(login, brandName);
  const scene = knownLoginScene(login?.scene, customScenes);

  return (
    <Dialog
      fullScreen
      open={open}
      onClose={onClose}
      slotProps={{ paper: { 'aria-label': 'Sign-in screen preview' } }}
    >
      <Button
        variant="contained"
        onClick={onClose}
        autoFocus
        sx={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 2,
          bgcolor: '#ffffff',
          color: '#111111',
          '&:hover': { bgcolor: '#e8e8e8' },
          // Dark and light rings: visible on every scene.
          '&.Mui-focusVisible': { boxShadow: '0 0 0 3px #111111, 0 0 0 5px #ffffff' },
        }}
      >
        Close
      </Button>
      <LoginScene scene={scene} customScenes={customScenes} accent={login?.accent} image={login?.image} crawl={text.crawl}>
        <LoginForm variant={scene ?? 'plain'} accent={login?.accent} text={text} onSubmit={noSignIn} preview />
      </LoginScene>
    </Dialog>
  );
}

/** UI Preferences > Branding & login: the app name and the sign-in screen's scene and text. */
export function BrandingLoginTab({ onOpenScenes }: { onOpenScenes?: () => void }) {
  const brand = useConfigStore((s) => s.config.brand);
  const login = useConfigStore((s) => s.config.login);
  const adminBrand = useConfigStore((s) => s.baseConfig?.brand);
  const adminLogin = useConfigStore((s) => s.baseConfig?.login);
  const updateBrand = useConfigStore((s) => s.updateBrand);
  const updateLogin = useConfigStore((s) => s.updateLogin);
  const [previewOpen, setPreviewOpen] = useState(false);

  const customScenes = useConfigStore((s) => s.config.scenes);

  const scene = knownLoginScene(login?.scene, customScenes);
  const brandName = resolveBrandName(brand?.name);

  const setText = (key: TextKey | 'crawl', value: string) => updateLogin({ [key]: orUnset(value) });

  const handleSceneChange = (value: string) => {
    const parsed = loginSceneSchema.safeParse(value);
    updateLogin({ scene: parsed.success ? parsed.data : undefined });
  };

  const sceneOptions: ScenePickerOption[] = [
    {
      value: NO_SCENE,
      label: 'None',
      hint: 'The standard sign-in card in your theme',
      preview: <SceneThumb surface="sign-in" width={TILE_WIDTH} />,
    },
    ...SCENE_OPTIONS.map(({ id, label, hint }) => ({
      value: id,
      label,
      hint,
      preview: <BuiltInThumb scene={id} accent={scene === id ? login?.accent : undefined} />,
    })),
    ...(customScenes ?? []).map((custom) => ({
      value: customSceneRef(custom.id),
      label: custom.name,
      hint: 'Your own scene, made under Scenes',
      preview: <SceneThumb scene={custom} surface="sign-in" width={TILE_WIDTH} />,
    })),
    {
      value: 'image',
      label: 'Your picture',
      hint: 'Upload a photo or point to an image address; the form floats on a frosted card above it',
      preview: <PictureThumb image={login?.image} />,
    },
  ];

  const textIsDefault = TEXT_KEYS.every((key) => login?.[key] === adminLogin?.[key]);
  const resetText = () =>
    updateLogin(Object.fromEntries(TEXT_KEYS.map((key) => [key, adminLogin?.[key]])) as Partial<LoginConfig>);

  const textField = (key: TextKey, label: string, placeholder: string, maxLength: number) => (
    <TextField
      fullWidth
      size="small"
      label={label}
      value={login?.[key] ?? ''}
      placeholder={placeholder}
      onChange={(e) => setText(key, e.target.value)}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength } }}
    />
  );

  return (
    <Box sx={{ py: 3 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 3, maxWidth: 640 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 280px' }}>
          Name this interface and dress up its sign-in screen. Empty fields use the default shown in grey.
        </Typography>
        <Button variant="outlined" startIcon={<VisibilityIcon />} onClick={() => setPreviewOpen(true)}>
          Preview sign-in screen
        </Button>
      </Box>

      <GroupHeader
        title="App name"
        onReset={() => updateBrand({ name: adminBrand?.name })}
        resetDisabled={brand?.name === adminBrand?.name}
      />
      <TextField
        fullWidth
        size="small"
        label="App name"
        value={brand?.name ?? ''}
        placeholder={DEFAULT_BRAND_NAME}
        onChange={(e) => updateBrand({ name: orUnset(e.target.value) })}
        helperText="Shown in the header, the menu, the sign-in screen and the browser tab."
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: MAX.name } }}
        sx={{ maxWidth: 640 }}
      />

      <Divider sx={{ my: 3 }} />

      <GroupHeader
        title="Sign-in scene"
        onReset={() => updateLogin({ scene: adminLogin?.scene })}
        resetDisabled={scene === adminLogin?.scene}
      >
        Artwork drawn around the sign-in form. Animations stop when your system asks for reduced motion.
      </GroupHeader>
      <ScenePicker label="Sign-in scene" value={scene ?? NO_SCENE} options={sceneOptions} onChange={handleSceneChange} />
      {onOpenScenes && (
        <Button size="small" onClick={onOpenScenes} sx={{ mt: 1 }}>
          Make your own scene
        </Button>
      )}

      {scene === 'image' ? (
        <>
          <Divider sx={{ my: 3 }} />
          <ImageControl />
        </>
      ) : (
        sceneSchema.safeParse(scene).success && (
          <>
            <Divider sx={{ my: 3 }} />
            <AccentControl />
          </>
        )
      )}

      <Divider sx={{ my: 3 }} />

      <GroupHeader title="Sign-in text" onReset={resetText} resetDisabled={textIsDefault}>
        The title follows the app name unless you set one.
      </GroupHeader>
      <Grid container spacing={2} sx={{ maxWidth: 640 }}>
        <Grid size={{ xs: 12 }}>{textField('title', 'Title', brandName, MAX.title)}</Grid>
        <Grid size={{ xs: 12 }}>{textField('subtitle', 'Subtitle', LOGIN_TEXT_DEFAULTS.subtitle, MAX.subtitle)}</Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          {textField('usernameLabel', 'Username label', LOGIN_TEXT_DEFAULTS.usernameLabel, MAX.label)}
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          {textField('passwordLabel', 'Password label', LOGIN_TEXT_DEFAULTS.passwordLabel, MAX.label)}
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          {textField('buttonLabel', 'Button label', LOGIN_TEXT_DEFAULTS.buttonLabel, MAX.label)}
        </Grid>
      </Grid>

      {scene === 'starfield' && (
        <>
          <Divider sx={{ my: 3 }} />
          <GroupHeader
            title="Text crawl"
            onReset={() => updateLogin({ crawl: adminLogin?.crawl })}
            resetDisabled={login?.crawl === adminLogin?.crawl}
          >
            Rolls up the screen above the form on the Deep space scene.
          </GroupHeader>
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="Crawl text"
            value={login?.crawl ?? ''}
            placeholder={LOGIN_TEXT_DEFAULTS.crawl}
            onChange={(e) => setText('crawl', e.target.value)}
            helperText={`${(login?.crawl ?? '').length} / ${MAX.crawl}`}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: MAX.crawl } }}
            sx={{ maxWidth: 640 }}
          />
        </>
      )}

      <LoginPreviewDialog open={previewOpen} onClose={() => setPreviewOpen(false)} />
    </Box>
  );
}

/** A built-in sign-in scene as a tile: the real screen without its form, scaled down and still. */
function BuiltInThumb({ scene, accent }: { scene: SceneId; accent?: string }) {
  return (
    <SceneThumb surface="sign-in" width={TILE_WIDTH}>
      {/* The screens fill the viewport's height; here they fill the tile's stage. */}
      <Box sx={{ height: '100%', overflow: 'hidden', '& > *': { height: '100%', minHeight: '0 !important' }, '& *': { animation: 'none !important' } }}>
        <LoginScene scene={scene} accent={accent}>
          {null}
        </LoginScene>
      </Box>
    </SceneThumb>
  );
}

/** The saved sign-in picture as a tile, or an icon while there is none. */
function PictureThumb({ image }: { image: string | undefined }) {
  const src = safeLoginImage(image);
  return (
    <SceneThumb surface="sign-in" width={TILE_WIDTH}>
      {src ? (
        <Box component="img" src={src} alt="" referrerPolicy="no-referrer" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover' }}>
          <ImageIcon color="action" sx={{ fontSize: 280 }} />
        </Box>
      )}
    </SceneThumb>
  );
}
