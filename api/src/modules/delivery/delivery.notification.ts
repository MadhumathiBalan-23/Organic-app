import { prisma } from '../../config/db';
import { NotificationService } from '../notifications/notification.service';

export class DeliveryNotificationService {
  /**
   * Handle delivery and order status transitions
   */
  public static async onOrderStatusChanged(params: {
    orderId: string;
    oldStatus?: string;
    newStatus: string;
    customerPhone?: string;
    customerName?: string;
    deliveryTime?: string;
    amount?: number;
  }) {
    const { orderId, newStatus, customerPhone, customerName, deliveryTime, amount } = params;
    const cleanStatus = String(newStatus || '').toUpperCase().trim();

    // 1. ORDER_PACKED
    if (cleanStatus === 'PACKED' || cleanStatus === 'PROCESSING') {
      await NotificationService.publishEvent({
        eventType: 'ORDER_PACKED',
        orderId,
        customerPhone,
        customerName,
        deliveryTime,
        idempotencyKey: `${orderId}_PACKED`
      });
    }

    // 2. OUT_FOR_DELIVERY
    if (cleanStatus === 'OUT_FOR_DELIVERY' || cleanStatus === 'PICKED_UP') {
      await NotificationService.publishEvent({
        eventType: 'OUT_FOR_DELIVERY',
        orderId,
        customerPhone,
        customerName,
        deliveryTime: deliveryTime || '07:30 AM',
        idempotencyKey: `${orderId}_OUT_FOR_DELIVERY`
      });
    }

    // 3. ORDER_DELIVERED
    if (cleanStatus === 'DELIVERED') {
      await NotificationService.publishEvent({
        eventType: 'ORDER_DELIVERED',
        orderId,
        customerPhone,
        customerName,
        amount,
        idempotencyKey: `${orderId}_DELIVERED`
      });
    }

    // 4. DELIVERY_FAILED
    if (cleanStatus === 'FAILED' || cleanStatus === 'CANCELLED') {
      await NotificationService.publishEvent({
        eventType: 'DELIVERY_FAILED',
        orderId,
        customerPhone,
        customerName,
        idempotencyKey: `${orderId}_FAILED`
      });
    }
  }

  /**
   * Handle delivery rescheduling or ETA change
   */
  public static async onDeliveryRescheduled(params: {
    orderId: string;
    newDeliveryTime: string;
    customerPhone?: string;
    customerName?: string;
  }) {
    await NotificationService.publishEvent({
      eventType: 'DELIVERY_RESCHEDULED',
      orderId: params.orderId,
      customerPhone: params.customerPhone,
      customerName: params.customerName,
      newDeliveryTime: params.newDeliveryTime,
      idempotencyKey: `${params.orderId}_RESCHEDULE_${params.newDeliveryTime.replace(/[^a-zA-Z0-9]/g, '')}`
    });
  }

  /**
   * Background delivery delay scanner
   * Evaluates pending orders against delivery time slots
   */
  public static async scanAndDetectDelays(): Promise<{ scanned: number; delayedCount: number }> {
    const todayStr = new Date().toISOString().split('T')[0];
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    let delayedCount = 0;

    // 1. Scan regular Orders with pending delivery
    const pendingOrders = await prisma.order.findMany({
      where: {
        deliveryStatus: {
          in: ['PENDING_CONFIRMATION', 'CONFIRMED', 'PROCESSING', 'OUT_FOR_DELIVERY']
        }
      },
      include: { user: true }
    });

    for (const order of pendingOrders) {
      // Parse slot or default morning cutoff (07:00 AM)
      let cutoffMins = 7 * 60; // 07:00 AM
      const slotText = order.deliverySlot || '';

      if (slotText.includes('-')) {
        const parts = slotText.split('-');
        const endPart = parts[1]?.trim() || '';
        if (endPart.includes('08:00')) cutoffMins = 8 * 60;
        if (endPart.includes('09:00')) cutoffMins = 9 * 60;
        if (endPart.includes('07:00')) cutoffMins = 7 * 60;
      }

      // Check if current time is 15 minutes before or past cutoff
      const alertThresholdMins = cutoffMins - 15;

      if (currentMins >= alertThresholdMins) {
        const revisedDate = new Date(now.getTime() + 30 * 60000);
        const revisedTime = revisedDate.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });

        const idempotencyKey = `${order.id}_DELAY_${todayStr}`;

        const result = await NotificationService.publishEvent({
          eventType: 'DELIVERY_DELAYED',
          orderId: order.id,
          customerId: order.userId || undefined,
          customerPhone: order.customerPhone,
          customerName: order.customerName,
          orderNumber: order.id,
          newDeliveryTime: revisedTime,
          idempotencyKey
        });

        if (result.success && !result.skipped) {
          delayedCount++;
          console.log(`🚨 [Delay Watcher]: Delivery delay WhatsApp alert queued for order ${order.id} (${order.customerName})`);
        }
      }
    }

    return { scanned: pendingOrders.length, delayedCount };
  }
}
