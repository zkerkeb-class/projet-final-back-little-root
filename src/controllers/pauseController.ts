import type { Request, Response } from 'express';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { sendEventToUser } from '../services/sseService.js';

export const startPause = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const user = await User.findById(req.session.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        if (user.currentPauseStartedAt) {
            res.status(400).json({ error: 'Pause already started' });
            return;
        }

        user.currentPauseStartedAt = new Date();
        
        // Push pending pet need if one exists (so it doesn't interrupt focus)
        let petNeed = null;
        if (user.pendingPetNeed) {
            petNeed = user.pendingPetNeed;
            sendEventToUser(user._id.toString(), 'pet_need_update', { need: petNeed });
            user.pendingPetNeed = null; // Cleared since they've been notified
        }

        await user.save();

        res.status(200).json({ message: 'Pause started', petNeed });
    } catch (error) {
        console.error('[pause] startPause error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const stopPause = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const user = await User.findById(req.session.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        if (!user.currentPauseStartedAt) {
            res.status(400).json({ error: 'No active pause to stop' });
            return;
        }

        const now = new Date();
        const pauseDurationMs = now.getTime() - user.currentPauseStartedAt.getTime();
        const pauseDurationMinutes = pauseDurationMs / (1000 * 60);

        user.currentPauseStartedAt = null; // End pause

        let sporesEarned = 0;
        
        // Flat reward if pause is longer than 5 minutes
        if (pauseDurationMinutes >= 5) {
            sporesEarned = 5;
            user.sporeBalance += sporesEarned;

            const newTransaction = new Transaction({
                userId: user._id,
                amount: sporesEarned,
                type: 'event_reward',
                description: `Healthy pause reward (${Math.floor(pauseDurationMinutes)} minutes)`,
            });
            await newTransaction.save();
        }

        await user.save();

        res.status(200).json({ 
            message: 'Pause stopped', 
            pauseDurationMinutes: Math.floor(pauseDurationMinutes),
            sporesEarned,
            newBalance: user.sporeBalance 
        });
    } catch (error) {
        console.error('[pause] stopPause error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
