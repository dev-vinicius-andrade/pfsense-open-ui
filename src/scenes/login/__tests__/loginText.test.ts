import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_CRAWL,
  LOGIN_TEXT_DEFAULTS,
  resolveBrandName,
  resolveHeaderTitle,
  resolveLoginText,
} from '@/scenes/loginText';

describe('resolveLoginText', () => {
  it('gives today\'s sign-in text when nothing is set', () => {
    expect(resolveLoginText(undefined)).toEqual({
      title: 'pfSense UI',
      subtitle: 'Sign in to manage your firewall',
      usernameLabel: 'Username',
      passwordLabel: 'Password',
      buttonLabel: 'Sign In',
      crawl: DEFAULT_CRAWL,
    });
  });

  it('uses each value that is set', () => {
    const text = resolveLoginText(
      {
        title: 'Bridge',
        subtitle: 'Identify yourself',
        usernameLabel: 'Call sign',
        passwordLabel: 'Pass phrase',
        buttonLabel: 'Engage',
        crawl: 'A short crawl.',
      },
      'Ignored brand',
    );
    expect(text).toEqual({
      title: 'Bridge',
      subtitle: 'Identify yourself',
      usernameLabel: 'Call sign',
      passwordLabel: 'Pass phrase',
      buttonLabel: 'Engage',
      crawl: 'A short crawl.',
    });
  });

  it('falls back to the brand name for the title', () => {
    expect(resolveLoginText({}, 'Home Lab').title).toBe('Home Lab');
    expect(resolveLoginText({ title: 'Own title' }, 'Home Lab').title).toBe('Own title');
  });

  it('treats blank values as unset', () => {
    const text = resolveLoginText({ title: '  ', subtitle: '', buttonLabel: ' ', crawl: '' }, '   ');
    expect(text.title).toBe(DEFAULT_BRAND_NAME);
    expect(text.subtitle).toBe(LOGIN_TEXT_DEFAULTS.subtitle);
    expect(text.buttonLabel).toBe('Sign In');
    expect(text.crawl).toBe(DEFAULT_CRAWL);
  });

  it('keeps the button label default when a scene is set', () => {
    expect(resolveLoginText({ scene: 'purple-door' }).buttonLabel).toBe('Sign In');
  });

  it('has an original default crawl', () => {
    expect(DEFAULT_CRAWL).toMatch(/^Long ago, in a data centre far, far away/);
    expect(DEFAULT_CRAWL.length).toBeLessThanOrEqual(500);
  });
});

describe('resolveBrandName', () => {
  it('trims the name and falls back to pfSense UI', () => {
    expect(resolveBrandName(undefined)).toBe('pfSense UI');
    expect(resolveBrandName('')).toBe('pfSense UI');
    expect(resolveBrandName('  Lab FW  ')).toBe('Lab FW');
  });
});

describe('resolveHeaderTitle', () => {
  it('shows the build-time title as before when no brand is set', () => {
    expect(resolveHeaderTitle(undefined, 'pfSense UI (Dev)')).toBe('pfSense UI (Dev)');
    expect(resolveHeaderTitle(undefined, undefined)).toBe('pfSense UI');
    expect(resolveHeaderTitle(undefined, '')).toBe('pfSense UI');
  });

  it('shows the brand name and keeps a trailing build tag', () => {
    expect(resolveHeaderTitle('Home Lab', 'pfSense UI (Dev)')).toBe('Home Lab (Dev)');
    expect(resolveHeaderTitle('Home Lab', 'pfSense UI')).toBe('Home Lab');
    expect(resolveHeaderTitle(' Home Lab ', undefined)).toBe('Home Lab');
  });
});
