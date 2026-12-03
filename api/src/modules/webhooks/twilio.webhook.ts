import { Request, Response } from 'express';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { NotificationRepository } from '../notifications/notification.repository';
import { prisma } from '../../config/db';

export class TwilioWebhookHandler {
  /**
   * Status Callback Endpoint
   * Twilio calls this when message status changes (queued, sent, delivered, read, failed, undelivered)
   */
  public static async handleStatusCallback(req: Request, res: Response) {
    try {
      const signature = (req.headers['x-twilio-signature'] as string) || '';
      const fullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

      // Validate signature
      const isValid = WhatsAppService.validateWebhookSignature(signature, fullUrl, req.body);
      if (!isValid) {
        console.warn('[Twilio Webhook]: Invalid Twilio signature detected.');
        return res.status(403).send('Invalid signature');
      }

      const { MessageSid, SmsSid, MessageStatus, SmsStatus, ErrorCode, ErrorMessage } = req.body;
      const sid = MessageSid || SmsSid;
      const rawStatus = MessageStatus || SmsStatus || 'UNKNOWN';
      const normalizedStatus = String(rawStatus).toUpperCase().trim();

      console.log(`[Twilio Webhook Callback]: Message SID ${sid} status update: ${normalizedStatus}${ErrorCode ? ` (Error: ${ErrorCode})` : ''}`);

      if (sid) {
        await NotificationRepository.updateHistoryStatus(
          sid,
          normalizedStatus,
          req.body,
          ErrorCode || ErrorMessage
        );
      }

      // Return standard TwiML 200 response
      res.type('text/xml');
      return res.status(200).send('<Response></Response>');
    } catch (err: any) {
      console.error('[Twilio Webhook Error]:', err.message);
      return res.status(500).send('<Response></Response>');
    }
  }

  /**
   * Incoming WhatsApp Message Callback
   * Handles customer replies, inquiries, and STOP / START opt-out requests
   */
  public static async handleIncomingMessage(req: Request, res: Response) {
    try {
      const { From, Body } = req.body;
      const cleanPhone = String(From || '').replace(/[^0-9]/g, '').slice(-10);
      const text = String(Body || '').trim().toUpperCase();

      console.log(`[Twilio Incoming WhatsApp]: From: ${From} | Message: "${text}"`);

      let replyText = '';

      // Check Opt-Out Keywords
      if (['STOP', 'UNSUBSCRIBE', 'OPTOUT', 'CANCEL'].includes(text)) {
        // Find customer by phone
        const user = await prisma.user.findFirst({
          where: { phoneNumber: { contains: cleanPhone } }
        });

        if (user) {
          await NotificationRepository.upsertCustomerPreferences(user.id, {
            marketingConsent: false,
            transactionalConsent: false,
            whatsAppEnabled: false,
            consentSource: 'WHATSAPP_STOP_REPLY'
          });
        }

        replyText =
          'You have successfully unsubscribed from Mathira Organic WhatsApp notifications. Reply START anytime to re-enable.';
      } else if (['START', 'UNSTOP', 'SUBSCRIBE'].includes(text)) {
        const user = await prisma.user.findFirst({
          where: { phoneNumber: { contains: cleanPhone } }
        });

        if (user) {
          await NotificationRepository.upsertCustomerPreferences(user.id, {
            marketingConsent: true,
            transactionalConsent: true,
            whatsAppEnabled: true,
            consentSource: 'WHATSAPP_START_REPLY'
          });
        }

        replyText =
          'Welcome back to Mathira Organic Farming WhatsApp updates! You will receive order and delivery notifications.';
      } else {
        replyText =
          'Hello from Mathira Organic Farming! 🌿 For customer support regarding orders or subscriptions, please contact our helpdesk or visit our mobile app.';
      }

      // Return TwiML response
      res.type('text/xml');
      return res.status(200).send(`
        <Response>
          <Message>${replyText}</Message>
        </Response>
      `);
    } catch (err: any) {
      console.error('[Twilio Incoming Webhook Error]:', err.message);
      res.type('text/xml');
      return res.status(500).send('<Response></Response>');
    }
  }
}
