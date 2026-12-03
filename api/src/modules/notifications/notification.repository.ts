import { prisma } from '../../config/db';
import {
  NotificationEventType,
  NotificationChannel,
  CustomerPreferencesDTO,
  NotificationTemplateDTO
} from './notification.types';

export class NotificationRepository {
  /**
   * Seed default approved WhatsApp templates if they do not exist
   */
  public static async seedDefaultTemplates() {
    const defaultTemplates: Array<{
      templateName: string;
      eventType: NotificationEventType;
      channel: NotificationChannel;
      templateContent: string;
      category: 'UTILITY' | 'MARKETING';
      variables: string[];
    }> = [
      {
        templateName: 'order_confirmation',
        eventType: 'ORDER_CONFIRMED',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 🌱\n\nYour Mathira order #{{order_number}} has been confirmed.\n\nOrder Amount: ₹{{amount}}\nExpected Delivery: {{delivery_time}}\n\nThank you for choosing Mathira Organic Farming! 💚',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number', 'amount', 'delivery_time']
      },
      {
        templateName: 'delivery_delay_alert',
        eventType: 'DELIVERY_DELAYED',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}},\n\nWe apologize for the inconvenience.\n\nYour Mathira order #{{order_number}} is taking longer than expected.\n\nUpdated Delivery Time: {{new_delivery_time}}\n\nThank you for your patience.',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number', 'new_delivery_time']
      },
      {
        templateName: 'out_for_delivery',
        eventType: 'OUT_FOR_DELIVERY',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 🛵\n\nYour Mathira organic products are on their way!\n\nOrder Number: {{order_number}}\nExpected Arrival: {{delivery_time}}\n\nPlease be available to receive your order.',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number', 'delivery_time']
      },
      {
        templateName: 'order_delivered_success',
        eventType: 'ORDER_DELIVERED',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 🌿\n\nYour Mathira order #{{order_number}} has been successfully delivered.\n\nThank you for supporting organic farming!\n\nWe hope you enjoy your fresh products.',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number']
      },
      {
        templateName: 'promotional_offer',
        eventType: 'NEW_OFFER',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 🌱\n\nSpecial Mathira Offer!\n\n{{offer_title}}\n\nGet {{discount}}% OFF on selected organic products.\n\nValid Until: {{expiry_date}}\n\nExplore our latest organic products.',
        category: 'MARKETING',
        variables: ['customer_name', 'offer_title', 'discount', 'expiry_date']
      },
      {
        templateName: 'payment_success',
        eventType: 'PAYMENT_SUCCESS',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 💳\n\nPayment of ₹{{amount}} for Mathira order #{{order_number}} was successful.\n\nThank you for shopping organic!',
        category: 'UTILITY',
        variables: ['customer_name', 'amount', 'order_number']
      },
      {
        templateName: 'order_packed',
        eventType: 'ORDER_PACKED',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 📦\n\nYour fresh farm order #{{order_number}} has been hygienically packed and is ready for dispatch.',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number']
      },
      {
        templateName: 'delivery_rescheduled',
        eventType: 'DELIVERY_RESCHEDULED',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}},\n\nYour Mathira order #{{order_number}} delivery has been rescheduled to {{new_delivery_time}}.\n\nWe appreciate your understanding.',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number', 'new_delivery_time']
      },
      {
        templateName: 'delivery_failed',
        eventType: 'DELIVERY_FAILED',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}},\n\nWe could not complete the delivery of your order #{{order_number}} today.\n\nOur customer care team will reach out to you shortly.',
        category: 'UTILITY',
        variables: ['customer_name', 'order_number']
      },
      {
        templateName: 'subscription_reminder',
        eventType: 'SUBSCRIPTION_REMINDER',
        channel: 'WHATSAPP',
        templateContent:
          'Hello {{customer_name}}! 🥛\n\nYour daily organic subscription ({{product_name}}) is scheduled for delivery tomorrow at {{delivery_time}}.\n\nEnjoy fresh organic goodness from Mathira Farms!',
        category: 'UTILITY',
        variables: ['customer_name', 'product_name', 'delivery_time']
      }
    ];

    for (const t of defaultTemplates) {
      try {
        const existing = await prisma.notificationTemplates.findUnique({
          where: { templateName: t.templateName }
        });
        if (!existing) {
          await prisma.notificationTemplates.create({
            data: {
              templateName: t.templateName,
              eventType: t.eventType,
              channel: t.channel,
              templateContent: t.templateContent,
              category: t.category,
              variables: JSON.stringify(t.variables),
              language: 'en',
              approvalStatus: 'APPROVED',
              isActive: true
            }
          });
        }
      } catch (err: any) {
        console.warn(`[Template Seed Error] for ${t.templateName}:`, err.message);
      }
    }
  }

  /**
   * Find an active template for an event type and channel
   */
  public static async getTemplate(eventType: NotificationEventType, channel: NotificationChannel = 'WHATSAPP') {
    return prisma.notificationTemplates.findFirst({
      where: {
        eventType,
        channel,
        isActive: true
      }
    });
  }

  /**
   * List all notification templates
   */
  public static async getAllTemplates() {
    return prisma.notificationTemplates.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Upsert a template
   */
  public static async upsertTemplate(data: NotificationTemplateDTO) {
    const variablesStr = Array.isArray(data.variables)
      ? JSON.stringify(data.variables)
      : typeof data.variables === 'string'
      ? data.variables
      : '[]';

    if (data.id) {
      return prisma.notificationTemplates.update({
        where: { id: data.id },
        data: {
          templateName: data.templateName,
          eventType: data.eventType,
          channel: data.channel,
          templateContent: data.templateContent,
          twilioContentSid: data.twilioContentSid,
          language: data.language || 'en',
          category: data.category || 'UTILITY',
          approvalStatus: data.approvalStatus || 'APPROVED',
          variables: variablesStr,
          isActive: data.isActive !== undefined ? data.isActive : true
        }
      });
    }

    return prisma.notificationTemplates.create({
      data: {
        templateName: data.templateName,
        eventType: data.eventType,
        channel: data.channel,
        templateContent: data.templateContent,
        twilioContentSid: data.twilioContentSid,
        language: data.language || 'en',
        category: data.category || 'UTILITY',
        approvalStatus: data.approvalStatus || 'APPROVED',
        variables: variablesStr,
        isActive: data.isActive !== undefined ? data.isActive : true
      }
    });
  }

  /**
   * Get customer preferences or return default preferences
   */
  public static async getCustomerPreferences(customerId: string): Promise<CustomerPreferencesDTO> {
    const pref = await prisma.customerNotificationPreferences.findUnique({
      where: { customerId }
    });

    if (pref) {
      return {
        customerId: pref.customerId,
        whatsAppEnabled: pref.whatsAppEnabled,
        smsEnabled: pref.smsEnabled,
        pushEnabled: pref.pushEnabled,
        transactionalConsent: pref.transactionalConsent,
        marketingConsent: pref.marketingConsent,
        consentSource: pref.consentSource || 'APP_REGISTRATION'
      };
    }

    // Default preferences: Transactional WhatsApp is enabled by default
    return {
      customerId,
      whatsAppEnabled: true,
      smsEnabled: true,
      pushEnabled: true,
      transactionalConsent: true,
      marketingConsent: false,
      consentSource: 'DEFAULT'
    };
  }

  /**
   * Upsert customer preferences
   */
  public static async upsertCustomerPreferences(customerId: string, data: Partial<CustomerPreferencesDTO>) {
    return prisma.customerNotificationPreferences.upsert({
      where: { customerId },
      update: {
        whatsAppEnabled: data.whatsAppEnabled,
        smsEnabled: data.smsEnabled,
        pushEnabled: data.pushEnabled,
        transactionalConsent: data.transactionalConsent,
        marketingConsent: data.marketingConsent,
        consentSource: data.consentSource || 'USER_UPDATE'
      },
      create: {
        customerId,
        whatsAppEnabled: data.whatsAppEnabled !== undefined ? data.whatsAppEnabled : true,
        smsEnabled: data.smsEnabled !== undefined ? data.smsEnabled : true,
        pushEnabled: data.pushEnabled !== undefined ? data.pushEnabled : true,
        transactionalConsent: data.transactionalConsent !== undefined ? data.transactionalConsent : true,
        marketingConsent: data.marketingConsent !== undefined ? data.marketingConsent : false,
        consentSource: data.consentSource || 'USER_REGISTRATION'
      }
    });
  }

  /**
   * Check idempotency / existing event to prevent duplicate notifications
   */
  public static async checkEventIdempotency(key: string) {
    if (!key) return null;
    return prisma.notificationEvents.findUnique({
      where: { idempotencyKey: key }
    });
  }

  /**
   * Record raw notification event
   */
  public static async recordEvent(params: {
    eventType: NotificationEventType;
    customerId?: string;
    orderId?: string;
    eventData: any;
    idempotencyKey?: string;
  }) {
    return prisma.notificationEvents.create({
      data: {
        eventType: params.eventType,
        customerId: params.customerId || null,
        orderId: params.orderId || null,
        eventData: JSON.stringify(params.eventData),
        idempotencyKey: params.idempotencyKey || null,
        status: 'PENDING'
      }
    });
  }

  /**
   * Update notification event status
   */
  public static async updateEventStatus(id: string, status: string) {
    return prisma.notificationEvents.update({
      where: { id },
      data: { status }
    });
  }

  /**
   * Save sent/queued message to NotificationHistory
   */
  public static async createHistory(data: {
    customerId?: string;
    orderId?: string;
    eventType: NotificationEventType;
    channel?: NotificationChannel;
    recipient: string;
    providerMessageId?: string;
    messageContent: string;
    status: string;
    errorMessage?: string;
  }) {
    return prisma.notificationHistory.create({
      data: {
        customerId: data.customerId || null,
        orderId: data.orderId || null,
        eventType: data.eventType,
        channel: data.channel || 'WHATSAPP',
        recipient: data.recipient,
        providerMessageId: data.providerMessageId || null,
        messageContent: data.messageContent,
        status: data.status,
        errorMessage: data.errorMessage || null,
        sentAt: data.status === 'SENT' || data.status === 'QUEUED' ? new Date() : null
      }
    });
  }

  /**
   * Update NotificationHistory from provider callback or retry
   */
  public static async updateHistoryStatus(
    providerMessageId: string,
    status: string,
    rawCallback?: any,
    errorCode?: string
  ) {
    const existing = await prisma.notificationHistory.findFirst({
      where: { providerMessageId }
    });

    if (!existing) {
      console.warn(`[Notification Repository]: History record not found for SID ${providerMessageId}`);
      return null;
    }

    const updateData: any = { status };
    if (status === 'DELIVERED') updateData.deliveredAt = new Date();
    if (status === 'READ') updateData.readAt = new Date();
    if (status === 'SENT' && !existing.sentAt) updateData.sentAt = new Date();

    const updated = await prisma.notificationHistory.update({
      where: { id: existing.id },
      data: updateData
    });

    // Record delivery log
    await prisma.notificationDeliveryLogs.create({
      data: {
        notificationId: existing.id,
        providerStatus: status,
        errorCode: errorCode || null,
        providerResponse: rawCallback ? JSON.stringify(rawCallback) : null
      }
    });

    return updated;
  }

  /**
   * Query NotificationHistory with filters and pagination
   */
  public static async getHistory(filters: {
    customerId?: string;
    orderId?: string;
    eventType?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    const where: any = {};

    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.orderId) where.orderId = filters.orderId;
    if (filters.eventType) where.eventType = filters.eventType;
    if (filters.status) where.status = filters.status;
    if (filters.search) {
      where.OR = [
        { recipient: { contains: filters.search } },
        { messageContent: { contains: filters.search } },
        { providerMessageId: { contains: filters.search } }
      ];
    }

    const [items, total] = await Promise.all([
      prisma.notificationHistory.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.limit || 50,
        skip: filters.offset || 0,
        include: {
          deliveryLogs: {
            orderBy: { createdAt: 'desc' },
            take: 5
          }
        }
      }),
      prisma.notificationHistory.count({ where })
    ]);

    return { items, total };
  }

  /**
   * Get aggregation stats for dashboard
   */
  public static async getStats() {
    const [
      totalNotifications,
      deliveredCount,
      failedCount,
      pendingCount,
      whatsappCount,
      campaignsCount,
      historyItems
    ] = await Promise.all([
      prisma.notificationHistory.count(),
      prisma.notificationHistory.count({ where: { status: 'DELIVERED' } }),
      prisma.notificationHistory.count({ where: { status: { in: ['FAILED', 'UNDELIVERED'] } } }),
      prisma.notificationHistory.count({ where: { status: { in: ['QUEUED', 'SENDING', 'ACCEPTED'] } } }),
      prisma.notificationHistory.count({ where: { channel: 'WHATSAPP' } }),
      prisma.notificationCampaign.count({ where: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } }),
      prisma.notificationHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { createdAt: true, status: true, channel: true, eventType: true }
      })
    ]);

    const deliverySuccessPercentage = totalNotifications > 0
      ? Number(((deliveredCount / totalNotifications) * 100).toFixed(1))
      : 100;

    return {
      totalNotifications,
      successfullyDelivered: deliveredCount,
      failedNotifications: failedCount,
      pendingNotifications: pendingCount,
      whatsAppMessagesSent: whatsappCount,
      deliverySuccessPercentage,
      activeCampaigns: campaignsCount,
      recentHistory: historyItems
    };
  }
}
