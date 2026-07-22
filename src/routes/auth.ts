import { Router } from 'express';
import { register, login, hasUserMiddleware, logout, getMe } from '../controllers/authController.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.use(hasUserMiddleware); // All routes below require authentication
router.post('/logout', logout);
router.get('/me', getMe);

export default router;
