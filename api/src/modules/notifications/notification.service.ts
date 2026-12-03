import { prisma } from '../../config/db';
import { NotificationRepository } from './notification.repository';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { NotificationQueueService } from '../../queues/notification.queue';
import { NotificationEventPayload, NotificationTemplateDTO } from './notification.types';

export class NotificationService {
  /**
   * Central Event Publisher
   * Called by business workflows (Order, Delivery, Cron, Campaigns)
   */
  public static async publishEvent(payload: NotificationEventPayload): Promise<{
    success: boolean;
    eventId?: string;
    skipped?: boolean;
    reason?: string;
  }> {
    try {
      // 1. Duplicate & Idempotency Protection
      if (payload.idempotencyKey) {
        const existing = await NotificationRepository.checkEventIdempotency(payload.idempotencyKey);
        if (existing) {
          console.log(`[Notification Service]: Duplicate event ignored for idempotency key "${payload.idempotencyKey}"`);
          return { success: true, eventId: existing.id, skipped: true, reason: 'DUPLICATE_IDEMPOTENT_EVENT' };
        }
      }

      // 2. Persist NotificationEvent
      const eventRecord = await NotificationRepository.recordEvent({
        eventType: payload.eventType,
        customerId: payload.customerId,
        orderId: payload.orderId,
        eventData: payload,
        idempotencyKey: payload.idempotencyKey
      });

      // 3. Enqueue to BullMQ Queue (or direct fallback)
      await NotificationQueueService.enqueue({
        ...payload,
        metadata: { ...payload.metadata, internalEventId: eventRecord.id }
      });

      return {
        success: true,
        eventId: eventRecord.id
      };
    } catch (err: any) {
      console.error('[Notification Service Publish Error]:', err.message);
      return { success: false, reason: err.message };
    }
  }

  /**
   * Process Notification Job from Worker
   */
  public static async processNotificationJob(payload: NotificationEventPayload) {
    const internalEventId = payload.metadata?.internalEventId;

    try {
      // 1. Resolve Customer Information & Phone Number
      let recipientPhone = payload.customerPhone;
      let customerName = payload.customerName;
      let customerId = payload.customerId;

      if ((!recipientPhone || !customerName) && payload.orderId) {
        const order = await prisma.order.findUnique({
          where: { id: payload.orderId },
          include: { user: true }
        });
        if (order) {
          if (!recipientPhone) recipientPhone = order.customerPhone;
          if (!customerName) customerName = order.customerName;
          if (!customerId) customerId = order.userId || undefined;
        }
      }

      if ((!recipientPhone || !customerName) && customerId) {
        const user = await prisma.user.findUnique({ where: { id: customerId } });
        if (user) {
          if (!recipientPhone) recipientPhone = user.phoneNumber;
          if (!customerName) customerName = user.fullName;
        }
      }

      if (!recipientPhone) {
        console.warn(`[Notification Worker]: No phone number available for event ${payload.eventType}. Cannot send.`);
        if (internalEventId) await NotificationRepository.updateEventStatus(internalEventId, 'FAILED');
        return { success: false, reason: 'MISSING_RECIPIENT_PHONE' };
      }

      // 2. Validate Customer Notification Preferences & Marketing Consent
      if (customerId) {
        const preferences = await NotificationRepository.getCustomerPreferences(customerId);

        if (!preferences.whatsAppEnabled) {
          console.log(`[Notification Worker]: Customer ${customerId} has disabled WhatsApp notifications. Skipping.`);
          return { success: true, skipped: true, reason: 'WHATSAPP_DISABLED_BY_USER' };
        }

        if (payload.eventType === 'NEW_OFFER' && !preferences.marketingConsent) {
          console.log(`[Notification Worker]: Customer ${customerId} has not opted-in to marketing consent. Skipping offer.`);
          return { success: true, skipped: true, reason: 'MARKETING_CONSENT_NOT_GRANTED' };
        }

        if (payload.eventType !== 'NEW_OFFER' && !preferences.transactionalConsent) {
          console.log(`[Notification Worker]: Customer ${customerId} has opted out of transactional messages. Skipping.`);
          return { success: true, skipped: true, reason: 'TRANSACTIONAL_CONSENT_OPTED_OUT' };
        }
      }

      // 3. Find Template for Event Type
      const template = await NotificationRepository.getTemplate(payload.eventType, 'WHATSAPP');
      let messageContent = '';

      const variables: Record<string, any> = {
        customer_name: customerName || 'Valued Customer',
        order_number: payload.orderNumber || payload.orderId || 'ORD-INFO',
        amount: payload.amount || '0',
        delivery_time: payload.deliveryTime || '07:00 AM',
        new_delivery_time: payload.newDeliveryTime || '07:30 AM',
        offer_title: payload.offerTitle || 'Organic Special',
        discount: payload.discount || '15',
        expiry_date: payload.expiryDate || 'End of Week',
        product_name: payload.productName || 'Fresh Organic Produce'
      };

      if (template) {
        messageContent = WhatsAppService.renderTemplate(template.templateContent, variables);
      } else if (payload.customMessage) {
        messageContent = payload.customMessage;
      } else {
        messageContent = `Hello ${variables.customer_name}! Update regarding your Mathira Organic order #${variables.order_number}: ${payload.eventType}.`;
      }

      // 4. Send Message via Twilio WhatsApp API
      const sendResult = await WhatsAppService.sendMessage({
        to: recipientPhone,
        body: messageContent
      });

      // 5. Save Record in NotificationHistory
      const historyRecord = await NotificationRepository.createHistory({
        customerId,
        orderId: payload.orderId,
        eventType: payload.eventType,
        channel: 'WHATSAPP',
        recipient: recipientPhone,
        providerMessageId: sendResult.messageSid,
        messageContent,
        status: sendResult.status,
        errorMessage: sendResult.errorMessage
      });

      // 6. Record Initial Delivery Log
      if (historyRecord && sendResult.rawResponse) {
        await NotificationRepository.updateHistoryStatus(
          sendResult.messageSid || historyRecord.id,
          sendResult.status,
          sendResult.rawResponse,
          sendResult.errorMessage
        );
      }

      if (internalEventId) {
        await NotificationRepository.updateEventStatus(
          internalEventId,
          sendResult.success ? 'COMPLETED' : 'FAILED'
        );
      }

      return {
        success: sendResult.success,
        messageSid: sendResult.messageSid,
        status: sendResult.status,
        historyId: historyRecord.id
      };
    } catch (err: any) {
      console.error('[Notification Worker Error]:', err.message);
      if (internalEventId) await NotificationRepository.updateEventStatus(internalEventId, 'FAILED');
      return { success: false, error: err.message };
    }
  }

  /**
   * Retry sending a failed notification
   */
  public static async retryNotification(historyId: string) {
    const history = await prisma.notificationHistory.findUnique({
      where: { id: historyId }
    });

    if (!history) {
      throw new Error('Notification record not found');
    }

    if (history.status === 'DELIVERED') {
      throw new Error('Cannot retry a notification that has already been delivered successfully.');
    }

    const sendResult = await WhatsAppService.sendMessage({
      to: history.recipient,
      body: history.messageContent
    });

    await prisma.notificationHistory.update({
      where: { id: historyId },
      data: {
        providerMessageId: sendResult.messageSid || history.providerMessageId,
        status: sendResult.status,
        errorMessage: sendResult.errorMessage || null,
        sentAt: new Date()
      }
    });

    await prisma.notificationDeliveryLogs.create({
      data: {
        notificationId: historyId,
        providerStatus: sendResult.status,
        errorCode: sendResult.errorMessage || null,
        providerResponse: JSON.stringify(sendResult.rawResponse || {})
      }
    });

    return {
      success: sendResult.success,
      status: sendResult.status,
      messageSid: sendResult.messageSid
    };
  }
}
