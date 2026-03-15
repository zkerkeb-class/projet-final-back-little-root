import type { Request, Response } from 'express';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

const PASSIVE_SPORES_PER_MINUTE = 0.5; // Example gamification math: 1 spore every 2 minutes

export const getTerrariumState = async (req: Request, res: Response): Promise<void> => {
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

        const now = new Date();
        const lastSync = user.lastSyncTime;
        
        // Calculate minutes elapsed since last sync
        const minutesElapsed = (now.getTime() - lastSync.getTime()) / (1000 * 60);

        // Calculate passive spores earned (floor it to avoid fractional spores)
        const sporesEarned = Math.floor(minutesElapsed * PASSIVE_SPORES_PER_MINUTE);

        if (sporesEarned > 0) {
            user.sporeBalance += sporesEarned;
            
            // Record the transaction
            const newTransaction = new Transaction({
                userId: user._id,
                amount: sporesEarned,
                type: 'passive_generation',
                description: `Passive generation for ${Math.floor(minutesElapsed)} minutes offline`,
            });
            await newTransaction.save();
        }

        // Always update lastSyncTime on state fetch
        user.lastSyncTime = now;
        await user.save();

        // Calculate game cycle percentage (0.0 to 1.0) based on 90-minute day
        const NINETY_MINUTES_MS = 90 * 60 * 1000;
        const totalGameTimeMs = now.getTime() - user.gameTimeOffset;
        const gameCycleRatio = (totalGameTimeMs % NINETY_MINUTES_MS) / NINETY_MINUTES_MS;

        res.status(200).json({
            sporeBalance: user.sporeBalance,
            activePetId: user.activePetId,
            petCustomization: user.petCustomization,
            lastSyncTime: user.lastSyncTime,
            inDreamMode: user.inDreamMode,
            gameCycleRatio, // 0.0 (Dawn) -> 0.5 (Dusk) -> 0.99 (Night)
            isPaused: !!user.currentPauseStartedAt,
            // activeEvents and upgrades would go here once implemented
            activeEvents: [], 
            upgrades: []
        });

    } catch (error) {
        console.error('[terrarium] getTerrariumState error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const customizePet = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { customizationData } = req.body;

        const user = await User.findById(req.session.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        user.petCustomization = customizationData || {};
        await user.save();

        res.status(200).json({ message: 'Pet customization updated', petCustomization: user.petCustomization });
    } catch (error) {
        console.error('[terrarium] customizePet error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const getFoundItems = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        // Mock response for now, to be backed by a DB collection later
        res.status(200).json([]);
    } catch (error) {
        console.error('[terrarium] getFoundItems error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const claimFoundItem = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { eventId } = req.body;

        if (!eventId) {
            res.status(400).json({ error: 'eventId is required' });
            return;
        }

        // Mock logic: assume item is claimed successfully
        res.status(200).json({ message: 'Item claimed successfully', eventId });
    } catch (error) {
        console.error('[terrarium] claimFoundItem error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
