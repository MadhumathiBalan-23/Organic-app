import { Router } from 'express';
import { CampaignController } from './campaign.controller';

const router = Router();

router.post('/campaigns', CampaignController.create);
router.get('/campaigns', CampaignController.getAll);
router.get('/campaigns/:id', CampaignController.getById);
router.put('/campaigns/:id', CampaignController.update);
router.post('/campaigns/:id/schedule', CampaignController.schedule);
router.post('/campaigns/:id/send', CampaignController.send);

export default router;
