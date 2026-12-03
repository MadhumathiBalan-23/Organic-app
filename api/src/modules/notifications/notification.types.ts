export type NotificationEventType =
  | 'ORDER_CONFIRMED'
  | 'PAYMENT_SUCCESS'
  | 'ORDER_PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERY_DELAYED'
  | 'DELIVERY_RESCHEDULED'
  | 'ORDER_DELIVERED'
  | 'DELIVERY_FAILED'
  | 'NEW_OFFER'
  | 'SUBSCRIPTION_REMINDER';

export type NotificationChannel = 'WHATSAPP' | 'SMS' | 'PUSH' | 'IN_APP';

export type NotificationDeliveryStatus =
  | 'QUEUED'
  | 'ACCEPTED'
  | 'SENDING'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'UNDELIVERED';

export interface NotificationEventPayload {
  eventType: NotificationEventType;
  customerId?: string;
  customerPhone?: string;
  customerName?: string;
  orderId?: string;
  orderNumber?: string;
  amount?: number | string;
  deliveryTime?: string;
  newDeliveryTime?: string;
  offerTitle?: string;
  discount?: number | string;
  expiryDate?: string;
  productName?: string;
  itemsSummary?: string;
  customMessage?: string;
  metadata?: Record<string, any>;
  idempotencyKey?: string;
}

export interface CustomerPreferencesDTO {
  customerId: string;
  whatsAppEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  transactionalConsent: boolean;
  marketingConsent: boolean;
  consentSource?: string;
}

export interface NotificationTemplateDTO {
  id?: string;
  templateName: string;
  eventType: NotificationEventType;
  channel: NotificationChannel;
  twilioContentSid?: string;
  templateContent: string;
  language?: string;
  category?: 'UTILITY' | 'MARKETING';
  approvalStatus?: 'APPROVED' | 'PENDING' | 'REJECTED';
  variables?: string[];
  isActive?: boolean;
}

export interface SendWhatsAppResult {
  success: boolean;
  messageSid?: string;
  status: NotificationDeliveryStatus;
  isSimulated: boolean;
  errorMessage?: string;
  rawResponse?: any;
}
