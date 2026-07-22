import type { Request, Response } from 'express';
import User from '../models/User.js';
import Task from '../models/Task.js';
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

        if (user.activePauseTaskId) {
            res.status(400).json({ error: 'Pause already started' });
            return;
        }

        // Suspend active task timer if one is running
        if (user.activeTaskId && user.activeTaskStartedAt) {
            const currentTask = await Task.findById(user.activeTaskId);
            if (currentTask) {
                const msSpent = Date.now() - user.activeTaskStartedAt.getTime();
                currentTask.timeSpentMinutes += msSpent / 60000;
                await currentTask.save();
            }
            user.activeTaskStartedAt = undefined;
        }

        // Create a temporary Pause task
        const pauseTask = new Task({
            userId: user._id,
            title: 'Taking a pause',
            type: 'pause',
            rewardType: 'timer' // To track timeSpentMinutes
        });
        await pauseTask.save();

        user.activePauseTaskId = pauseTask._id as any;
        
        // Push pending pet need if one exists
        let petNeed = null;
        if (user.pendingPetNeed) {
            petNeed = user.pendingPetNeed;
            sendEventToUser(user._id.toString(), 'pet_need_update', { need: petNeed });
            user.pendingPetNeed = undefined;
        }

        await user.save();

        res.status(200).json({ message: 'Pause started', pauseTaskId: pauseTask._id, petNeed });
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

        if (!user.activePauseTaskId) {
            res.status(400).json({ error: 'No active pause to stop' });
            return;
        }

        const pauseTask = await Task.findById(user.activePauseTaskId);
        user.activePauseTaskId = undefined;

        let sporesEarned = 0;
        let pauseDurationMinutes = 0;

        if (pauseTask) {
            const now = new Date();
            pauseDurationMinutes = (now.getTime() - pauseTask.createdAt.getTime()) / 60000;
            
            pauseTask.completed = true;
            pauseTask.timeSpentMinutes = pauseDurationMinutes;
            await pauseTask.save();

            // Flat reward if pause is longer than 5 minutes
            if (pauseDurationMinutes >= 5) {
                sporesEarned = 5;
                user.spores += sporesEarned;

                const newTransaction = new Transaction({
                    userId: user._id,
                    amount: sporesEarned,
                    type: 'event_reward',
                    description: `Healthy pause reward (${Math.floor(pauseDurationMinutes)} minutes)`,
                });
                await newTransaction.save();
            }
        }

        // Resume active task if there is one
        if (user.activeTaskId) {
            user.activeTaskStartedAt = new Date();
        }

        await user.save();

        res.status(200).json({ 
            message: 'Pause stopped', 
            pauseDurationMinutes: Math.floor(pauseDurationMinutes),
            sporesEarned,
            newBalance: user.spores 
        });
    } catch (error) {
        console.error('[pause] stopPause error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
