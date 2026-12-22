import type { SceneId } from '@/config/schema';
import type { SceneMode, SceneRecipe } from './scenePalette';

/**
 * Colours of the scenes that use one drawer everywhere: behind the app (a dark and a light recipe, held
 * to the text contrast rules of `resolveScenePalette`) and on the sign-in screen (`SIGN_IN_ART`, vivid,
 * because the form brings its own card). The older scenes have separate sign-in artwork instead.
 */
export type ArtSceneId = Exclude<SceneId, 'starfield' | 'purple-door' | 'pub'>;

export interface SignInArt {
  base: [string, string];
  overlays: Record<string, string>;
  lines: Record<string, string>;
  /** Overlays and lines that take the user's scene colour (`login.accent`). */
  accentKeys: string[];
}

export const isArtScene = (scene: string | undefined): scene is ArtSceneId =>
  scene !== undefined && Object.hasOwn(SIGN_IN_ART, scene);

/** Each scene's own main colour on the sign-in screen. */
export const ART_ACCENTS: Record<ArtSceneId, string> = {
  skyline: '#ffcb74',
  'neon-grid': '#ff4fb4',
  rain: '#8fb8ff',
  aurora: '#54f0a8',
  circuit: '#3fe0a0',
};

export const ART_RECIPES: Record<ArtSceneId, Record<SceneMode, SceneRecipe>> = {
  skyline: {
    dark: {
      base: ['#060914', '#121a30'],
      overlays: {
        haze: 'rgba(255, 176, 104, 0.1)',
        far: 'rgba(30, 42, 74, 0.6)',
        near: 'rgba(4, 7, 15, 0.9)',
        vignette: 'rgba(0, 0, 0, 0.35)',
      },
      stacks: [['haze', 'far'], ['haze', 'near'], ['haze', 'vignette'], ['vignette']],
      lines: {
        star: 'rgba(220, 230, 255, 0.5)',
        windowWarm: 'rgba(255, 203, 116, 0.5)',
        windowCool: 'rgba(150, 196, 255, 0.4)',
      },
    },
    light: {
      base: ['#f5f8fc', '#fbf8f4'],
      overlays: {
        haze: 'rgba(255, 214, 170, 0.08)',
        far: 'rgba(112, 138, 184, 0.03)',
        near: 'rgba(80, 106, 156, 0.025)',
        vignette: 'rgba(60, 80, 120, 0.015)',
      },
      stacks: [['far', 'near', 'vignette'], ['haze', 'far', 'near', 'vignette']],
      lines: {
        star: 'rgba(120, 140, 180, 0)',
        windowWarm: 'rgba(214, 150, 60, 0.28)',
        windowCool: 'rgba(90, 130, 190, 0.22)',
      },
    },
  },
  'neon-grid': {
    dark: {
      base: ['#0a0618', '#170a2c'],
      overlays: {
        sun: 'rgba(255, 96, 150, 0.12)',
        glow: 'rgba(196, 60, 220, 0.12)',
        floor: 'rgba(6, 3, 16, 0.6)',
        vignette: 'rgba(0, 0, 0, 0.35)',
      },
      stacks: [['sun', 'glow'], ['floor', 'glow'], ['vignette']],
      lines: {
        grid: 'rgba(255, 79, 180, 0.42)',
        horizon: 'rgba(120, 226, 255, 0.5)',
        star: 'rgba(226, 214, 255, 0.45)',
      },
    },
    light: {
      base: ['#faf6fd', '#fdf5f8'],
      overlays: {
        sun: 'rgba(255, 120, 150, 0.05)',
        glow: 'rgba(210, 130, 230, 0.03)',
        floor: 'rgba(255, 255, 255, 0.5)',
        vignette: 'rgba(90, 40, 120, 0.015)',
      },
      stacks: [['sun', 'glow', 'vignette'], ['floor', 'glow', 'vignette']],
      lines: {
        grid: 'rgba(200, 70, 160, 0.26)',
        horizon: 'rgba(90, 120, 210, 0.35)',
        star: 'rgba(150, 120, 190, 0.25)',
      },
    },
  },
  rain: {
    dark: {
      base: ['#0b1017', '#101820'],
      overlays: {
        lampWarm: 'rgba(255, 176, 96, 0.1)',
        lampCool: 'rgba(90, 150, 230, 0.12)',
        mist: 'rgba(150, 176, 204, 0.07)',
        vignette: 'rgba(0, 0, 0, 0.4)',
      },
      stacks: [['lampWarm', 'mist'], ['lampCool', 'mist'], ['vignette']],
      lines: {
        dropFar: 'rgba(170, 196, 230, 0.2)',
        dropNear: 'rgba(196, 218, 246, 0.34)',
      },
    },
    light: {
      base: ['#f3f6f9', '#f6f8fa'],
      overlays: {
        lampWarm: 'rgba(255, 196, 130, 0.05)',
        lampCool: 'rgba(120, 170, 230, 0.04)',
        mist: 'rgba(255, 255, 255, 0.4)',
        vignette: 'rgba(60, 80, 110, 0.015)',
      },
      stacks: [['lampWarm', 'vignette'], ['lampCool', 'vignette'], ['mist', 'vignette']],
      lines: {
        dropFar: 'rgba(90, 120, 160, 0.16)',
        dropNear: 'rgba(80, 110, 150, 0.28)',
      },
    },
  },
  aurora: {
    dark: {
      base: ['#050a14', '#0a1622'],
      overlays: {
        curtainA: 'rgba(64, 222, 150, 0.16)',
        curtainB: 'rgba(130, 110, 240, 0.16)',
        ridge: 'rgba(3, 8, 14, 0.85)',
        vignette: 'rgba(0, 0, 0, 0.35)',
      },
      stacks: [['curtainA', 'curtainB'], ['curtainB', 'curtainA', 'ridge'], ['vignette']],
      lines: { star: 'rgba(220, 236, 255, 0.5)' },
    },
    light: {
      base: ['#f4f9fa', '#f7f9fb'],
      overlays: {
        curtainA: 'rgba(90, 200, 160, 0.045)',
        curtainB: 'rgba(140, 130, 220, 0.03)',
        ridge: 'rgba(80, 110, 130, 0.03)',
        vignette: 'rgba(50, 90, 100, 0.01)',
      },
      stacks: [['curtainA', 'curtainB', 'vignette'], ['curtainA', 'curtainB', 'ridge', 'vignette']],
      lines: { star: 'rgba(110, 140, 160, 0.3)' },
    },
  },
  circuit: {
    dark: {
      base: ['#06120f', '#0a1a16'],
      overlays: {
        sheen: 'rgba(80, 230, 170, 0.06)',
        vignette: 'rgba(0, 0, 0, 0.4)',
      },
      stacks: [['sheen'], ['vignette']],
      lines: {
        trace: 'rgba(90, 200, 160, 0.16)',
        lit: 'rgba(63, 224, 160, 0.5)',
        pad: 'rgba(214, 178, 96, 0.4)',
      },
    },
    light: {
      base: ['#f4f9f7', '#f2f8f5'],
      overlays: {
        sheen: 'rgba(255, 255, 255, 0.5)',
        vignette: 'rgba(30, 90, 70, 0.02)',
      },
      stacks: [['vignette'], ['sheen', 'vignette']],
      lines: {
        trace: 'rgba(40, 130, 100, 0.14)',
        lit: 'rgba(20, 150, 105, 0.34)',
        pad: 'rgba(170, 130, 50, 0.32)',
      },
    },
  },
};

export const SIGN_IN_ART: Record<ArtSceneId, SignInArt> = {
  skyline: {
    base: ['#0a0f2a', '#3b2a52'],
    overlays: {
      haze: 'rgba(255, 146, 96, 0.42)',
      far: 'rgba(38, 42, 84, 0.95)',
      near: 'rgba(8, 10, 24, 1)',
      vignette: 'rgba(0, 0, 0, 0.35)',
    },
    lines: {
      star: 'rgba(232, 238, 255, 0.8)',
      windowWarm: 'rgba(255, 203, 116, 0.9)',
      windowCool: 'rgba(160, 206, 255, 0.7)',
    },
    accentKeys: ['windowWarm'],
  },
  'neon-grid': {
    base: ['#0b0524', '#3d1052'],
    overlays: {
      sun: 'rgba(255, 150, 110, 0.9)',
      glow: 'rgba(255, 70, 170, 0.35)',
      floor: 'rgba(10, 4, 28, 0.95)',
      vignette: 'rgba(0, 0, 0, 0.35)',
    },
    lines: {
      grid: 'rgba(255, 79, 180, 0.8)',
      horizon: 'rgba(140, 232, 255, 0.9)',
      star: 'rgba(236, 226, 255, 0.7)',
    },
    accentKeys: ['grid', 'glow'],
  },
  rain: {
    base: ['#0a1018', '#18242f'],
    overlays: {
      lampWarm: 'rgba(255, 172, 92, 0.34)',
      lampCool: 'rgba(96, 152, 240, 0.34)',
      mist: 'rgba(150, 178, 208, 0.16)',
      vignette: 'rgba(0, 0, 0, 0.45)',
    },
    lines: {
      dropFar: 'rgba(143, 184, 255, 0.32)',
      dropNear: 'rgba(143, 184, 255, 0.55)',
    },
    accentKeys: ['dropFar', 'dropNear', 'lampCool'],
  },
  aurora: {
    base: ['#040a16', '#0c2230'],
    overlays: {
      curtainA: 'rgba(84, 240, 168, 0.7)',
      curtainB: 'rgba(150, 116, 255, 0.6)',
      ridge: 'rgba(3, 8, 14, 1)',
      vignette: 'rgba(0, 0, 0, 0.35)',
    },
    lines: { star: 'rgba(228, 240, 255, 0.8)' },
    accentKeys: ['curtainA'],
  },
  circuit: {
    base: ['#04110d', '#0b211b'],
    overlays: {
      sheen: 'rgba(63, 224, 160, 0.16)',
      vignette: 'rgba(0, 0, 0, 0.5)',
    },
    lines: {
      trace: 'rgba(90, 200, 160, 0.28)',
      lit: 'rgba(63, 224, 160, 0.85)',
      pad: 'rgba(224, 186, 100, 0.7)',
    },
    accentKeys: ['lit', 'sheen'],
  },
};
