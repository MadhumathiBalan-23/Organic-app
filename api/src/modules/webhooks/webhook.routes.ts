import { Router } from 'express';
import { TwilioWebhookHandler } from './twilio.webhook';

const router = Router();

// Twilio Webhooks
router.post('/webhooks/twilio/status', TwilioWebhookHandler.handleStatusCallback);
router.post('/webhooks/twilio/incoming', TwilioWebhookHandler.handleIncomingMessage);

export default router;
