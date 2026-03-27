import type { Request, Response } from 'express';
import MarketItem, { type IMarketItem } from '../models/MarketItem.js';
import { type IUser } from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { sendEventToUser } from '../services/sseService.js';

type MarketState = {
    owned: IMarketItem[];
    toBuy: IMarketItem[];
}

const transformToId = (items: IMarketItem[]) => 
    items.map(item => ({ ...item.toObject(), id: item._id, _id: undefined }));

export const getMarketState = async (user: IUser): Promise<MarketState> => {
    console.log(`[market] Fetching market state for user ${user.username}...`);
    // Fetch owned and filter out those that are not currently active due to replacement rule
    const owned = (await MarketItem.find({ $or: [{ _id: { $in: user.ownedItems } }, { price: null }] }).sort({ _id: 1}))
        .filter(item => item.replaces && item.requires ? user.ownedItems.includes(item.requires as any) : true);

    // Fetch toBuy items from DB
    const ownedIds = owned.map(item => item._id);
    const toBuy = await MarketItem.find({
        _id: { $nin: ownedIds },
        price: { $ne: null },
        $or: [{ requires: null }, { requires: { $in: ownedIds } }]
    }).sort({ _id: 1 });

    console.log(`[market] getMarketState for user ${user.username}: ${owned.length} owned, ${toBuy.length} to buy`);
    return { owned: transformToId(owned), toBuy: transformToId(toBuy) };
}

export const buyMarketItem = async (req: Request, res: Response): Promise<void> => {
    try {
        const user: IUser = (req as any).user;
        const { itemId } = req.params;

        const ownedIds = await MarketItem.find({ $or: [{ _id: { $in: user.ownedItems } }, { price: null }] }).distinct('_id');
        const item = await MarketItem.findOne({
            $and: [{ _id: itemId }, { _id: { $nin: ownedIds } }],
            price: { $ne: null, $lte: user.spores },
            $or: [{ requires: null }, { requires: { $in: ownedIds } }]
        });
        if (!item) {
            res.status(404).json({ error: 'Item not found' });
            return;
        }

        // Perform purchase
        user.spores -= item.price!;
        user.ownedItems.push(item._id);
        await user.save();

        // Record transaction
        await new Transaction({
            userId: user._id,
            amount: -item.price!, // Negative amount for spending
            type: 'market_purchase',
            description: `Purchased market item: ${item.name}`,
        }).save();

        const marketState = await getMarketState(user);
        sendEventToUser(user._id.toString(), 'market_update', marketState);
        res.status(200);
    } catch (error) {
        console.error('[market] buyMarketItem error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
