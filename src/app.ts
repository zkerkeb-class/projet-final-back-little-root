import express from 'express';
import cors from 'cors';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import transactionRoutes from './routes/transactions.js';
import terrariumRoutes from './routes/terrarium.js';
import marketRoutes from './routes/market.js';
import { sseHandler } from './services/sseService.js';
import { trackActivityMiddleware } from './middlewares/activityTracker.js';
import { hasUserMiddleware } from './controllers/authController.js';

// Extend the session data interface for TypeScript
declare module 'express-session' {
    interface SessionData {
        userId: string;
    }
}

export const setupApp = (mongoURI: string) => {
    const app = express();
    
    app.use(cors({
        origin: 'http://localhost:5173',
        credentials: true
    }));

    app.use(express.json());

    // Session configuration
    app.use(
        session({
            secret: process.env.SESSION_SECRET || 'super-secret-little-root-key',
            resave: false,
            saveUninitialized: false,
            store: MongoStore.create({
                mongoUrl: mongoURI,
                collectionName: 'sessions',
            }),
            cookie: {
                maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
                secure: process.env.NODE_ENV === 'production',
                httpOnly: true,
                sameSite: 'lax',
            },
        })
    );

    app.use(trackActivityMiddleware);

    // Routes
    app.use('/api/auth', authRoutes);
    
    app.use(hasUserMiddleware);
    app.use('/api/tasks', taskRoutes);
    app.use('/api/transactions', transactionRoutes);
    app.use('/api/terrarium', terrariumRoutes);
    app.use('/api/market', marketRoutes);
    app.get('/api/events', sseHandler);

    app.get('/', (req, res) => {
        res.json({ message: 'Welcome to the Little Root API!' });
    });

    app.get('/health', (req, res) => {
        res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    return app;
};
