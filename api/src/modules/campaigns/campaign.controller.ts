import { Request, Response } from 'express';
import { CampaignService } from './campaign.service';

export class CampaignController {
  public static async create(req: Request, res: Response) {
    try {
      const { title, description, templateId, targetSegment, scheduledAt } = req.body;
      if (!title) {
        return res.status(400).json({ success: false, message: 'Campaign title is required.' });
      }

      const campaign = await CampaignService.createCampaign({
        title,
        description,
        templateId,
        targetSegment,
        scheduledAt
      });

      return res.status(201).json({ success: true, data: campaign });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async getAll(req: Request, res: Response) {
    try {
      const campaigns = await CampaignService.getCampaigns();
      return res.json({ success: true, data: campaigns });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async getById(req: Request, res: Response) {
    try {
      const campaign = await CampaignService.getCampaignById(req.params.id);
      if (!campaign) {
        return res.status(404).json({ success: false, message: 'Campaign not found' });
      }
      return res.json({ success: true, data: campaign });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async update(req: Request, res: Response) {
    try {
      const campaign = await CampaignService.updateCampaign(req.params.id, req.body);
      return res.json({ success: true, data: campaign });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  public static async schedule(req: Request, res: Response) {
    try {
      const { scheduledAt } = req.body;
      if (!scheduledAt) {
        return res.status(400).json({ success: false, message: 'scheduledAt date is required.' });
      }
      const campaign = await CampaignService.scheduleCampaign(req.params.id, scheduledAt);
      return res.json({ success: true, data: campaign });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  public static async send(req: Request, res: Response) {
    try {
      const campaign = await CampaignService.sendCampaign(req.params.id);
      return res.json({
        success: true,
        message: 'Campaign broadcast dispatched to consented customer segment.',
        data: campaign
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }
}
