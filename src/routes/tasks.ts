import { Router } from 'express';
import { getTasks, createTask, updateTask, deleteTask, completeTask, startTask, stopTask } from '../controllers/taskController.js';

const router = Router();

router.get('/', getTasks);
router.post('/', createTask);
router.put('/:taskId', updateTask);
router.delete('/:taskId', deleteTask);

router.post('/:taskId/start', startTask);
router.post('/:taskId/stop', stopTask);
router.post('/:taskId/complete', completeTask);

export default router;
