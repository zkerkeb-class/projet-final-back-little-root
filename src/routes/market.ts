import { Router } from 'express';
import { buyMarketItem, getMarketState } from '../controllers/marketController.js';
import { sendEventToUser, registerTrigger } from '../services/sseService.js';

const router = Router();

router.post('/buy/:itemId', buyMarketItem);

// Register a trigger to send the current market state when a user connects to the SSE stream
registerTrigger(async (user) => {
    const marketState = await getMarketState(user);
    sendEventToUser(user._id.toString(), 'market_update', marketState);
});

export default router;
