import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import User from '../models/User.js';

export const register = async (req: Request, res: Response): Promise<void> => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            res.status(400).json({ error: 'Username and password are required' });
            return;
        }

        const existingUser = await User.findOne({ username });
        if (existingUser) {
            res.status(400).json({ error: 'Username is already taken' });
            return;
        }

        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        const newUser = new User({
            username,
            passwordHash,
            // User starts with no pet
            activePetId: null,
        });

        await newUser.save();

        req.session.userId = newUser._id.toString();

        res.status(201).json({
            message: 'User successfully created and logged in',
            user: {
                id: newUser._id,
                username: newUser.username,
                sporeBalance: newUser.sporeBalance,
                activePetId: newUser.activePetId,
            },
        });
    } catch (error) {
        console.error('[auth] Register error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            res.status(400).json({ error: 'Username and password are required' });
            return;
        }

        const user = await User.findOne({ username });
        if (!user) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        req.session.userId = user._id.toString();

        res.status(200).json({
            message: 'Logged in successfully',
            user: {
                id: user._id,
                username: user.username,
                sporeBalance: user.sporeBalance,
                activePetId: user.activePetId,
            },
        });
    } catch (error) {
        console.error('[auth] Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const logout = (req: Request, res: Response): void => {
    req.session.destroy((err) => {
        if (err) {
            console.error('[auth] Logout error:', err);
            res.status(500).json({ error: 'Could not log out' });
            return;
        }
        res.clearCookie('connect.sid');
        res.status(200).json({ message: 'Logged out successfully' });
    });
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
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

        res.status(200).json({
            user: {
                id: user._id,
                username: user.username,
                sporeBalance: user.sporeBalance,
                activePetId: user.activePetId,
            },
        });
    } catch (error) {
        console.error('[auth] getMe error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
