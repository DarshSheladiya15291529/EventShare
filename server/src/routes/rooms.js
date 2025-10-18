import express from 'express';
import {
  createRoom,
  joinRoom,
  getRoom,
  getUserRooms,
  leaveRoom
} from '../controllers/roomController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();


router.use(protect); // All routes require authentication

router.post('/', createRoom);
router.post('/join/:code', joinRoom);
router.get('/', getUserRooms);
router.get('/:roomId', getRoom);
router.delete('/:roomId', leaveRoom);

export default router;