import { Router } from 'express';
import { getTerrariumState, customizePet, getFoundItems, claimFoundItem } from '../controllers/terrariumController.js';
import { startPause, stopPause } from '../controllers/pauseController.js';

const router = Router();

router.get('/state', getTerrariumState);
router.patch('/pet/customize', customizePet);
router.get('/found-items', getFoundItems);
router.post('/events/found-item', claimFoundItem);

router.post('/pause/start', startPause);
router.post('/pause/stop', stopPause);

export default router;
