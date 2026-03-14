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

        const tasks = await Task.find({ userId: req.session.userId });
        res.status(200).json(tasks);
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

        const { title, description, type, estimatedMinutes } = req.body;

        if (!title || !type) {
            res.status(400).json({ error: 'Title and type are required' });
            return;
        }

        const newTask = new Task({
            userId: req.session.userId,
            title,
            description,
            type,
            estimatedMinutes,
        });

        await newTask.save();
        res.status(201).json(newTask);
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
        const { title, description, estimatedMinutes } = req.body;

        const updatedTask = await Task.findOneAndUpdate(
            { _id: taskId, userId: req.session.userId },
            { title, description, estimatedMinutes },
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

export const completeTask = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { taskId } = req.params;
        const { actualMinutesSpent } = req.body;

        const task = await Task.findOne({ _id: taskId, userId: req.session.userId });

        if (!task) {
            res.status(404).json({ error: 'Task not found' });
            return;
        }

        if (task.completed && task.type === 'one-off') {
            res.status(400).json({ error: 'Task is already completed' });
            return;
        }

        // Spore calculation logic: simplified for now
        const baseSpores = 5;
        const activeSpores = actualMinutesSpent ? Math.floor(actualMinutesSpent * 1.5) : 0;
        const sporesEarned = baseSpores + activeSpores;

        if (task.type === 'one-off') {
            task.completed = true;
            await task.save();
        }

        const user = await User.findById(req.session.userId);
        if (user) {
            user.sporeBalance += sporesEarned;
            await user.save();

            const newTransaction = new Transaction({
                userId: user._id,
                amount: sporesEarned,
                type: 'task_completion',
                description: `Completed task: ${task.title}`,
            });
            await newTransaction.save();
        }

        res.status(200).json({ message: 'Task completed', sporesEarned, newBalance: user?.sporeBalance });
    } catch (error) {
        console.error('[tasks] completeTask error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
