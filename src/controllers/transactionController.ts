import type { Request, Response } from 'express';
import Transaction from '../models/Transaction.js';

export const getTransactions = async (req: Request, res: Response): Promise<void> => {
    try {
        if (!req.session.userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const limit = parseInt(req.query.limit as string) || 20;
        const cursor = req.query.cursor as string;

        // Build the query
        const query: Record<string, any> = { userId: req.session.userId };

        // If a cursor is provided, we fetch transactions created *before* the cursor
        if (cursor) {
            // The cursor is expected to be a valid MongoDB ObjectId from the last item of the previous page
            query._id = { $lt: cursor };
        }

        // Fetch one extra item to determine if there is a next page
        const fetchLimit = limit + 1;

        const transactions = await Transaction.find(query)
            .sort({ _id: -1 }) // Sort descending by ID (which implicitly sorts by time)
            .limit(fetchLimit);

        let nextCursor: string | null = null;

        // If we got more items than the requested limit, we have a next page
        if (transactions.length > limit) {
            const nextItem = transactions.pop(); // Remove the extra item
            if (nextItem) {
                // The cursor for the next page is the ID of the last item *in the current set*
                // Wait, if we sort descending, popping removes the oldest in this batch.
                // The last item in the returned array (index limit - 1) is the cursor.
                nextCursor = transactions[transactions.length - 1]?._id.toString() || null;
            }
        }

        res.status(200).json({
            transactions,
            nextCursor,
        });
    } catch (error) {
        console.error('[transactions] getTransactions error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
