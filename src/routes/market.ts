import { Router } from 'express';
import { getMarketItems, buyMarketItem } from '../controllers/marketController.js';

const router = Router();

router.get('/items', getMarketItems);
router.post('/buy/:itemId', buyMarketItem);

export default router;
