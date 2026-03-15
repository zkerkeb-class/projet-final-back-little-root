import type { Request, Response, NextFunction } from 'express';
import User from '../models/User.js';

export const trackActivityMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Only track if logged in and the route is an action, not an SSE stream or passive state fetch
    if (req.session.userId && req.path !== '/api/events' && req.path !== '/api/terrarium/state') {
        try {
            const user = await User.findById(req.session.userId);
            if (user) {
                const now = new Date();

                // If they were in dream mode, they just woke up via this activity
                if (user.inDreamMode) {
                    // Calculate how long they were asleep
                    const msAsleep = now.getTime() - user.lastActivityTime.getTime();
                    // Increase gameTimeOffset by msAsleep so the in-game clock pauses during sleep
                    user.gameTimeOffset += msAsleep;
                    user.inDreamMode = false;
                }

                user.lastActivityTime = now;
                await user.save();
            }
        } catch (error) {
            console.error('[middleware] trackActivity error:', error);
        }
    }
    next();
};
