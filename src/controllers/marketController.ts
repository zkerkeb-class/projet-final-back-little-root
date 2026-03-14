import type { Request, Response } from 'express';
import MarketItem from '../models/MarketItem.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

export const getMarketItems = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const items = await MarketItem.find({});
        res.status(200).json(items);
    } catch (error) {
        console.error('[market] getMarketItems error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const buyMarketItem = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { itemId } = req.params;

        const user = await User.findById(req.session.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        const item = await MarketItem.findById(itemId);
        if (!item) {
            res.status(404).json({ error: 'Item not found' });
            return;
        }

        // Check if user already owns the item
        if (user.unlockedItems.includes(item._id as any)) {
            res.status(400).json({ error: 'You already own this item' });
            return;
        }

        // Check prerequisite
        if (item.prerequisiteId && !user.unlockedItems.includes(item.prerequisiteId as any)) {
            res.status(400).json({ error: 'You do not meet the prerequisite for this item' });
            return;
        }

        // Check balance
        if (user.sporeBalance < item.price) {
            res.status(400).json({ error: 'Not enough spores' });
            return;
        }

        // Perform purchase
        user.sporeBalance -= item.price;
        user.unlockedItems.push(item._id as any);

        // Auto-equip if it's their first pet
        if (item.type === 'pet' && !user.activePetId) {
            user.activePetId = item._id.toString();
        }

        await user.save();

        // Record transaction
        const newTransaction = new Transaction({
            userId: user._id,
            amount: -item.price, // Negative amount for spending
            type: 'market_purchase',
            description: `Purchased market item: ${item.name}`,
        });
        await newTransaction.save();

        res.status(200).json({
            message: 'Item purchased successfully',
            sporeBalance: user.sporeBalance,
            unlockedItems: user.unlockedItems,
            activePetId: user.activePetId,
        });
    } catch (error) {
        console.error('[market] buyMarketItem error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
