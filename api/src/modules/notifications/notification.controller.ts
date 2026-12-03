import { Request, Response } from 'express';
import { NotificationService } from './notification.service';
import { NotificationRepository } from './notification.repository';
import { NotificationEventType } from './notification.types';

export class NotificationController {
  /**
   * Manual dispatch or API triggered notification
   */
  public static async send(req: Request, res: Response) {
    try {
      const {
        eventType,
        customerId,
        customerPhone,
        customerName,
        orderId,
        orderNumber,
        amount,
        deliveryTime,
        newDeliveryTime,
        offerTitle,
        discount,
        expiryDate,
        customMessage
      } = req.body;

      if (!eventType) {
        return res.status(400).json({ success: false, message: 'eventType is required.' });
      }

      const result = await NotificationService.publishEvent({
        eventType: eventType as NotificationEventType,
        customerId,
        customerPhone,
        customerName,
        orderId,
        orderNumber,
        amount,
        deliveryTime,
        newDeliveryTime,
        offerTitle,
        discount,
        expiryDate,
        customMessage,
        idempotencyKey: req.body.idempotencyKey || `manual_${Date.now()}_${Math.random()}`
      });

      return res.status(200).json({ success: true, data: result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * Get notification history with filtering and pagination
   */
  public static async getHistory(req: Request, res: Response) {
    try {
      const { customerId, orderId, eventType, status, search, limit, page } = req.query;
      const parsedLimit = parseInt(limit as string, 10) || 50;
      const parsedPage = parseInt(page as string, 10) || 1;
      const offset = (parsedPage - 1) * parsedLimit;

      const result = await NotificationRepository.getHistory({
        customerId: customerId as string,
        orderId: orderId as string,
        eventType: eventType as string,
        status: status as string,
        search: search as string,
        limit: parsedLimit,
        offset
      });

      return res.json({
        success: true,
        data: result.items,
        total: result.total,
        page: parsedPage,
        limit: parsedLimit
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * Get notification history for specific customer
   */
  public static async getHistoryByCustomerId(req: Request, res: Response) {
    try {
      const { customerId } = req.params;
      const result = await NotificationRepository.getHistory({
        customerId,
        limit: 100
      });

      return res.json({
        success: true,
        data: result.items,
        total: result.total
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * Get all templates
   */
  public static async getTemplates(req: Request, res: Response) {
    try {
      const templates = await NotificationRepository.getAllTemplates();
      return res.json({ success: true, data: templates });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * Create new template
   */
  public static async createTemplate(req: Request, res: Response) {
    try {
      const template = await NotificationRepository.upsertTemplate(req.body);
      return res.status(201).json({ success: true, data: template });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  /**
   * Update existing template
   */
  public static async updateTemplate(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const template = await NotificationRepository.upsertTemplate({
        ...req.body,
        id
      });
      return res.json({ success: true, data: template });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  /**
   * Get customer preferences
   */
  public static async getPreferences(req: Request, res: Response) {
    try {
      const { customerId } = req.params;
      const preferences = await NotificationRepository.getCustomerPreferences(customerId);
      return res.json({ success: true, data: preferences });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * Update customer preferences
   */
  public static async updatePreferences(req: Request, res: Response) {
    try {
      const { customerId } = req.params;
      const updated = await NotificationRepository.upsertCustomerPreferences(customerId, req.body);
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  }

  /**
   * Retry failed message
   */
  public static async retry(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await NotificationService.retryNotification(id);
      return res.json({ success: true, data: result });
    } catch (err: any) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  /**
   * Notification Dashboard KPIs & Statistics
   */
  public static async getDashboardStats(req: Request, res: Response) {
    try {
      const stats = await NotificationRepository.getStats();
      return res.json({ success: true, data: stats });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
}
