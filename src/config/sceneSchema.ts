import { z } from 'zod';

/**
 * Scenes as configuration: the built-in ones by id, and user-defined ones (`[[scenes]]`) as a recipe of a
 * few layers. A recipe is data only (colours, bounded numbers, choices from fixed lists, optionally one
 * picture); the app alone turns it into styles (src/scenes/custom), so it can never carry CSS, SVG or HTML.
 */

/** `#rrggbb`. */
export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a #rrggbb colour');

/** An image the sign-in screen may show: a data URL of a raster image (what the uploader writes) or an http(s) / same-site path. No SVG, so it can never carry script. */
export const loginImageSchema = z
  .string()
  .max(900_000)
  .refine((v) => /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) || /^(https?:\/\/|\/)[^\s"'()<>]+$/.test(v), 'Use an uploaded image or an http(s) address');

/**
 * Built-in scenes: original artwork drawn with CSS and SVG (no image files, nothing fetched). A scene can
 * dress the sign-in screen (`login.scene`) and sit behind the whole app (`layout.backdrop`).
 */
export const sceneSchema = z.enum(['starfield', 'purple-door', 'pub', 'skyline', 'neon-grid', 'rain', 'aurora', 'circuit']);
export type SceneId = z.infer<typeof sceneSchema>;

const CUSTOM_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/;

/** `custom:<id>` names a scene from `[[scenes]]`. One that is not there (deleted, not in this pack) draws nothing. */
export const customSceneRefSchema = z.templateLiteral(['custom:', z.string().regex(CUSTOM_ID)]);
export type CustomSceneRef = z.infer<typeof customSceneRefSchema>;

/** Any scene: a built-in id or `custom:<id>`. */
export const sceneRefSchema = z.union([sceneSchema, customSceneRefSchema]);
export type SceneRef = z.infer<typeof sceneRefSchema>;

/** Scenes the sign-in screen can use: all of the above plus `image`, the user's own picture (`login.image`). */
export const loginSceneSchema = z.union([z.enum([...sceneSchema.options, 'image']), customSceneRefSchema]);
export type LoginSceneId = z.infer<typeof loginSceneSchema>;

export const MAX_CUSTOM_SCENES = 24;
export const MAX_SCENE_LAYERS = 8;
/** Longest picture one scene may carry, in characters. Small enough to travel in a layout pack (512 KB). */
export const MAX_SCENE_IMAGE_CHARS = 300_000;
/** All pictures of all scenes together: localStorage holds about 5 million characters for the whole app. */
export const MAX_SCENE_IMAGES_TOTAL_CHARS = 1_200_000;

export const scenePatternSchema = z.enum(['grid', 'dots', 'diagonal', 'waves', 'diamonds', 'circuit', 'floor', 'hills', 'skyline']);
export type ScenePattern = z.infer<typeof scenePatternSchema>;
export const sceneParticleSchema = z.enum(['stars', 'rain', 'snow', 'embers']);
export type SceneParticle = z.infer<typeof sceneParticleSchema>;

const opacity = (fallback: number) => z.number().min(0).max(1).default(fallback);
/** 0 stands still, 1 is the normal slow pace. */
const speed = (fallback: number) => z.number().min(0).max(3).default(fallback);

export const sceneLayerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('solid'), color: hexColorSchema, opacity: opacity(1) }),
  z.object({
    type: z.literal('gradient'),
    shape: z.enum(['linear', 'radial']).default('linear'),
    colors: z.array(hexColorSchema).min(2).max(4),
    /** Linear only: direction in degrees; 180 runs from top to bottom. */
    angle: z.number().min(0).max(360).default(180),
    /** Radial only: centre, in percent of the screen. */
    x: z.number().min(0).max(100).default(50),
    y: z.number().min(0).max(100).default(50),
    opacity: opacity(1),
  }),
  z.object({
    type: z.literal('pattern'),
    pattern: scenePatternSchema,
    color: hexColorSchema,
    opacity: opacity(0.5),
    scale: z.number().min(0.5).max(3).default(1),
    speed: speed(0),
  }),
  z.object({
    type: z.literal('particles'),
    kind: sceneParticleSchema,
    color: hexColorSchema,
    opacity: opacity(0.7),
    /** Particles per tile. */
    density: z.number().int().min(1).max(60).default(20),
    size: z.number().min(0.5).max(2).default(1),
    speed: speed(1),
  }),
  z.object({
    type: z.literal('image'),
    src: loginImageSchema.refine((v) => v.length <= MAX_SCENE_IMAGE_CHARS, 'This picture is too large for a scene'),
    opacity: opacity(1),
  }),
]);
export type SceneLayer = z.infer<typeof sceneLayerSchema>;
export type SceneLayerType = SceneLayer['type'];

/** A user-defined scene. Layers are painted in order: the first is at the back. */
export const customSceneSchema = z.object({
  id: z.string().regex(CUSTOM_ID),
  name: z.string().trim().min(1).max(40),
  layers: z
    .array(sceneLayerSchema)
    .min(1)
    .max(MAX_SCENE_LAYERS)
    .refine((layers) => layers.filter((l) => l.type === 'image').length <= 1, 'A scene may have one picture'),
});
export type CustomScene = z.infer<typeof customSceneSchema>;

/** Characters of embedded pictures in a scene (an address costs next to nothing). */
export const sceneImageChars = (scene: CustomScene): number =>
  scene.layers.reduce((sum, l) => sum + (l.type === 'image' && l.src.startsWith('data:') ? l.src.length : 0), 0);

/**
 * The scene list. Each problem is reported on the scene that causes it, so a saved list with one bad or
 * surplus scene loses that scene only (see `applyOverridesDetailed`).
 */
export const customScenesSchema = z.array(customSceneSchema).superRefine((scenes, ctx) => {
  const seen = new Set<string>();
  let pictures = 0;
  scenes.forEach((scene, i) => {
    pictures += sceneImageChars(scene);
    let message: string | undefined;
    if (i >= MAX_CUSTOM_SCENES) message = `at most ${MAX_CUSTOM_SCENES} scenes`;
    else if (seen.has(scene.id)) message = `duplicate scene id "${scene.id}"`;
    else if (pictures > MAX_SCENE_IMAGES_TOTAL_CHARS) message = 'the pictures of all scenes together are too large';
    if (message) ctx.addIssue({ code: 'custom', message, path: [i, 'id'] });
    seen.add(scene.id);
  });
});
