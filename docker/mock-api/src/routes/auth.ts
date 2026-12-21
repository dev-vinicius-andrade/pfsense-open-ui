import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AuthRequest, JWT_SECRET } from '../middleware/auth';

const router = Router();

// POST /api/v2/auth/jwt — login
router.post('/jwt', (req: AuthRequest, res: Response) => {
  // Real pfSense REST API v2 takes HTTP Basic credentials; a JSON body is kept for older clients.
  const header = req.headers.authorization;
  let { username, password } = (req.body ?? {}) as { username?: string; password?: string };
  if (header?.startsWith('Basic ')) {
    const decoded = Buffer.from(header.slice(6), 'base64').toString();
    const idx = decoded.indexOf(':');
    username = decoded.slice(0, idx);
    password = decoded.slice(idx + 1);
  }

  if (username === 'admin' && password === 'pfsense') {
    const payload = {
      username: 'admin',
      privileges: ['page-all'],
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: 3600 });
    res.json({
      status: 'ok',
      data: {
        token,
        expires_in: 3600,
      },
    });
  } else {
    res.status(401).json({
      status: 'error',
      code: 401,
      message: 'Invalid credentials',
    });
  }
});

// POST /api/v2/auth/logout
router.post('/logout', (_req: AuthRequest, res: Response) => {
  res.json({
    status: 'ok',
    data: null,
  });
});

export default router;