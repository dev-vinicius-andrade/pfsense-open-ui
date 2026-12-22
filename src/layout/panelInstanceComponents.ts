import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { BuiltinInstanceView, CustomWidgetInstanceView } from './PanelInstanceViews';
import type { PanelDefinition, PanelLayout } from './types';

/**
 * Panel components for panel instances. Each factory memoises its result, so an instance keeps
 * the same component identity across renders (a new one would remount the panel and drop its state).
 */

type InstanceComponent = LazyExoticComponent<ComponentType<{ panelId: string }>>;

interface InstanceProps {
  panelId: string;
  layout?: PanelLayout;
}

function asLazy(component: ComponentType<InstanceProps>): InstanceComponent {
  return lazy(() => Promise.resolve({ default: component }));
}

// Keyed by the source definition object: a re-registered page gets fresh wrappers. A definition
// belongs to exactly one page, so its sourcePageId never differs between calls.
const builtinComponents = new WeakMap<PanelDefinition, InstanceComponent>();

/**
 * Renders the built-in panel `source` of page `sourcePageId` with the instance's layout, inside
 * that page's panel context if it registered one (see BuiltinInstanceView).
 */
export function builtinInstanceComponent(source: PanelDefinition, sourcePageId?: string): InstanceComponent {
  const cached = builtinComponents.get(source);
  if (cached) return cached;
  const component = asLazy(({ layout }: InstanceProps) =>
    createElement(BuiltinInstanceView, { source, sourcePageId, layout }),
  );
  builtinComponents.set(source, component);
  return component;
}

const widgetComponents = new Map<string, InstanceComponent>();

/** Renders the custom widget `widgetId`, or a "Widget removed" placeholder (see CustomWidgetInstanceView). */
export function widgetInstanceComponent(widgetId: string): InstanceComponent {
  const cached = widgetComponents.get(widgetId);
  if (cached) return cached;
  const component = asLazy(() => createElement(CustomWidgetInstanceView, { widgetId }));
  widgetComponents.set(widgetId, component);
  return component;
}
