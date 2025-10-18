import express from 'express';
import {
  uploadMedia,
  getMedia,
  deleteMedia
} from '../controllers/mediaController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();


router.use(protect); // All routes require authentication

router.post('/:roomId', uploadMedia);
router.get('/:roomId/:fileId', getMedia);
router.delete('/:roomId/:fileId', deleteMedia);

export default router;