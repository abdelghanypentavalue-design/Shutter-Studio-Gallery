import { Router, Request, Response } from 'express';
import { login, logout, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.post('/login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  const session = login(email, password);
  if (!session) {
    res.status(401).json({ success: false, error: 'Invalid credentials' });
    return;
  }
  res.json({ success: true, data: session });
});

router.post('/logout', authMiddleware, (req: Request, res: Response) => {
  const token = req.headers.authorization?.slice(7);
  if (token) logout(token);
  res.json({ success: true });
});

router.get('/me', authMiddleware, (req: Request, res: Response) => {
  const user = (req as Request & { user: { email: string } }).user;
  res.json({ success: true, data: user });
});

export default router;
