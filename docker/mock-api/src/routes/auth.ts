import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AuthRequest, JWT_SECRET } from '../middleware/auth';

const router = Router();

// POST /api/v2/auth/jwt — login
router.post('/jwt', (req: AuthRequest, res: Response) => {
  const { username, password } = req.body;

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