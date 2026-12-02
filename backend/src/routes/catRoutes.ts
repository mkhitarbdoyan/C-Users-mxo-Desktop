import { Router } from 'express';

import {
  answerCat,
  endCat,
  getCat,
  listCatSessionHistory,
  startCat,
  writeCatSessionHistory,
} from '../controllers/catController';
import { requireAuth } from '../middleware/auth';

const catRoutes = Router();

catRoutes.post('/start', requireAuth, startCat);
catRoutes.get('/history', requireAuth, listCatSessionHistory);
catRoutes.get('/:id', requireAuth, getCat);
catRoutes.post('/:id/answers', requireAuth, answerCat);
catRoutes.post('/:id/end', requireAuth, endCat);
catRoutes.post('/:id/history', requireAuth, writeCatSessionHistory);

export default catRoutes;
