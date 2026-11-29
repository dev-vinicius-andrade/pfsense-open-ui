import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'pfsense-mock-secret';

export interface AuthRequest extends Request {
  user?: {
    username: string;
    privileges: string[];
  };
}

const PUBLIC_PATHS = [
  '/api/v2/auth/jwt',
  '/api/v2/auth/logout',
];

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  // Skip auth for public paths
  if (PUBLIC_PATHS.some(path => req.path === path)) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      status: 'error',
      code: 401,
      message: 'Unauthorized',
    });
    return;
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { username: string; privileges: string[] };
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({
      status: 'error',
      code: 401,
      message: 'Unauthorized',
    });
  }
}

export { JWT_SECRET };