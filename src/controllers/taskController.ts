import type { Request, Response } from 'express';
import Task from '../models/Task.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

export const getTasks = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const tasks = await Task.find({ userId: req.session.userId, type: { $ne: 'pause' } });
        
        const tasksWithRewards = tasks.map(t => {
            const obj = t.toObject() as any;
            if (t.rewardType === 'fixed') {
                obj.expectedReward = t.fixedRewardAmount;
            } else {
                obj.expectedReward = 5 + Math.floor((t.estimatedMinutes || 0) * 1.5);
            }
            return obj;
        });

        res.status(200).json(tasksWithRewards);
    } catch (error) {
        console.error('[tasks] getTasks error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const createTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { title, description, type, estimatedMinutes, cooldownMinutes, rewardType, fixedRewardAmount } = req.body;

        if (!title || !type) {
            res.status(400).json({ error: 'Title and type are required' });
            return;
        }

        const newTask = new Task({
            userId: req.session.userId,
            title,
            description,
            type,
            rewardType: rewardType || 'timer',
            fixedRewardAmount: fixedRewardAmount || 5,
            estimatedMinutes,
            cooldownMinutes: type === 'habit' ? (cooldownMinutes || 0) : 0,
        });

        await newTask.save();
        
        const obj = newTask.toObject() as any;
        obj.expectedReward = obj.rewardType === 'fixed' ? obj.fixedRewardAmount : (5 + Math.floor((obj.estimatedMinutes || 0) * 1.5));
        
        res.status(201).json(obj);
    } catch (error) {
        console.error('[tasks] createTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const updateTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { taskId } = req.params;
        const { title, description, estimatedMinutes, cooldownMinutes, rewardType, fixedRewardAmount } = req.body;

        const updatedTask = await Task.findOneAndUpdate(
            { _id: taskId, userId: req.session.userId },
            { title, description, estimatedMinutes, cooldownMinutes, rewardType, fixedRewardAmount },
            { new: true }
        );

        if (!updatedTask) {
            res.status(404).json({ error: 'Task not found' });
            return;
        }

        res.status(200).json(updatedTask);
    } catch (error) {
        console.error('[tasks] updateTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const deleteTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { taskId } = req.params;
        const user = await User.findById(req.session.userId);

        if (user && user.activeTaskId && user.activeTaskId.toString() === taskId) {
            user.activeTaskId = undefined;
            user.activeTaskStartedAt = undefined;
            await user.save();
        }

        const deletedTask = await Task.findOneAndDelete({ _id: taskId, userId: req.session.userId });

        if (!deletedTask) {
            res.status(404).json({ error: 'Task not found' });
            return;
        }

        res.status(204).send();
    } catch (error) {
        console.error('[tasks] deleteTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const startTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { taskId } = req.params;
        const user = await User.findById(req.session.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        const task = await Task.findOne({ _id: taskId, userId: req.session.userId });
        if (!task || task.completed) {
            res.status(400).json({ error: 'Task not found or already completed' });
            return;
        }

        if (task.rewardType === 'fixed') {
            res.status(400).json({ error: 'Fixed reward tasks cannot be started, just checked off.' });
            return;
        }

        // Stop current active task if there is one
        if (user.activeTaskId && user.activeTaskStartedAt && !user.activePauseTaskId) {
            const currentTask = await Task.findById(user.activeTaskId);
            if (currentTask) {
                const msSpent = Date.now() - user.activeTaskStartedAt.getTime();
                currentTask.timeSpentMinutes += msSpent / 60000;
                await currentTask.save();
            }
        }

        user.activeTaskId = task._id as any;
        // If user is paused, we don't start the timer yet. It will resume when pause stops.
        if (!user.activePauseTaskId) {
            user.activeTaskStartedAt = new Date();
        } else {
            user.activeTaskStartedAt = undefined;
        }

        await user.save();
        res.status(200).json({ message: 'Task started successfully' });
    } catch (error) {
        console.error('[tasks] startTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const stopTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const user = await User.findById(req.session.userId);
        if (!user || !user.activeTaskId) {
            res.status(400).json({ error: 'No active task to stop' });
            return;
        }

        if (user.activeTaskStartedAt && !user.activePauseTaskId) {
            const currentTask = await Task.findById(user.activeTaskId);
            if (currentTask) {
                const msSpent = Date.now() - user.activeTaskStartedAt.getTime();
                currentTask.timeSpentMinutes += msSpent / 60000;
                await currentTask.save();
            }
        }

        user.activeTaskId = undefined;
        user.activeTaskStartedAt = undefined;
        await user.save();

        res.status(200).json({ message: 'Task stopped' });
    } catch (error) {
        console.error('[tasks] stopTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const completeTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { taskId } = req.params;
        const user = await User.findById(req.session.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        const task = await Task.findOne({ _id: taskId, userId: req.session.userId });

        if (!task) {
            res.status(404).json({ error: 'Task not found' });
            return;
        }

        if (task.completed && task.type === 'one-off') {
            res.status(400).json({ error: 'Task is already completed' });
            return;
        }

        if (task.type === 'habit' && task.cooldownMinutes && task.cooldownMinutes > 0) {
            if (task.lastCompletedAt) {
                const now = new Date();
                const diffMinutes = (now.getTime() - task.lastCompletedAt.getTime()) / (1000 * 60);
                if (diffMinutes < task.cooldownMinutes) {
                    res.status(400).json({ 
                        error: 'Task is on cooldown', 
                        remainingMinutes: Math.ceil(task.cooldownMinutes - diffMinutes) 
                    });
                    return;
                }
            }
        }

        // Validate that timer tasks can only be completed if they are the active focus
        if (task.rewardType === 'timer' && (!user.activeTaskId || user.activeTaskId.toString() !== taskId.toString())) {
            res.status(400).json({ error: 'You can only complete a timer-based task while it is actively being worked on. Please start the task first.' });
            return;
        }

        let totalTimeSpentMinutes = task.timeSpentMinutes;

        // If this is the active task, tally the current run
        if (user.activeTaskId?.toString() === taskId.toString() && user.activeTaskStartedAt && !user.activePauseTaskId) {
            const msSpent = Date.now() - user.activeTaskStartedAt.getTime();
            totalTimeSpentMinutes += msSpent / 60000;
            task.timeSpentMinutes = totalTimeSpentMinutes;
            
            user.activeTaskId = undefined;
            user.activeTaskStartedAt = undefined;
        }

        let sporesEarned = 0;
        if (task.rewardType === 'fixed') {
            sporesEarned = task.fixedRewardAmount;
        } else {
            const baseSpores = 5;
            const activeSpores = Math.floor(totalTimeSpentMinutes * 1.5);
            sporesEarned = baseSpores + activeSpores;
        }

        if (task.type === 'one-off') {
            task.completed = true;
            task.overallTimeSpentMinutes += totalTimeSpentMinutes;
        } else if (task.type === 'habit') {
            task.lastCompletedAt = new Date();
            task.overallTimeSpentMinutes += totalTimeSpentMinutes;
            task.timeSpentMinutes = 0;
        }
        
        task.completionCount += 1;
        await task.save();

        user.spores += sporesEarned;
        await user.save();

        const newTransaction = new Transaction({
            userId: user._id,
            amount: sporesEarned,
            type: 'task_completion',
            description: `Completed task: ${task.title}`,
        });
        await newTransaction.save();

        res.status(200).json({ 
            message: 'Task completed', 
            sporesEarned, 
            newBalance: user.spores,
            completionCount: task.completionCount 
        });
    } catch (error) {
        console.error('[tasks] completeTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
