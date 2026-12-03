import { Router } from 'express';
import { NotificationController } from './notification.controller';
import { WhatsAppController } from '../whatsapp/whatsapp.controller';

const router = Router();

// Notification Management APIs
router.post('/notifications/send', NotificationController.send);
router.get('/notifications/history', NotificationController.getHistory);
router.get('/notifications/history/:customerId', NotificationController.getHistoryByCustomerId);
router.get('/notifications/templates', NotificationController.getTemplates);
router.post('/notifications/templates', NotificationController.createTemplate);
router.put('/notifications/templates/:id', NotificationController.updateTemplate);
router.get('/notifications/preferences/:customerId', NotificationController.getPreferences);
router.put('/notifications/preferences/:customerId', NotificationController.updatePreferences);
router.post('/notifications/retry/:id', NotificationController.retry);
router.get('/notifications/stats', NotificationController.getDashboardStats);

// Twilio WhatsApp Management APIs
router.get('/whatsapp/status', WhatsAppController.getStatus);
router.post('/whatsapp/send-test', WhatsAppController.sendTestMessage);

export default router;
