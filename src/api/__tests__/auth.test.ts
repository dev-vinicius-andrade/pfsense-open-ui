import { describe, it, expect, vi, beforeEach } from 'vitest';

const post = vi.fn();
vi.mock('../client', () => ({ post: (...args: unknown[]) => post(...args) }));

import { login } from '../auth';

describe('login', () => {
  beforeEach(() => post.mockReset());

  it('sends credentials as HTTP Basic auth with no body, as pfSense REST API v2 expects', async () => {
    post.mockResolvedValue({ data: { token: 't' } });
    await login('admin', 'secret');
    expect(post).toHaveBeenCalledWith('/auth/jwt', undefined, {
      auth: { username: 'admin', password: 'secret' },
    });
  });
});
