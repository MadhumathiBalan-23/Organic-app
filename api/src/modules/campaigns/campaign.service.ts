import { prisma } from '../../config/db';
import { NotificationService } from '../notifications/notification.service';
import { NotificationRepository } from '../notifications/notification.repository';

export class CampaignService {
  /**
   * Create a new marketing campaign
   */
  public static async createCampaign(data: {
    title: string;
    description?: string;
    templateId?: string;
    targetSegment?: string;
    scheduledAt?: string | Date;
  }) {
    return prisma.notificationCampaign.create({
      data: {
        title: data.title,
        description: data.description || null,
        templateId: data.templateId || null,
        targetSegment: data.targetSegment || 'ALL_OPTED_IN',
        status: data.scheduledAt ? 'SCHEDULED' : 'DRAFT',
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null
      }
    });
  }

  /**
   * List all campaigns
   */
  public static async getCampaigns() {
    return prisma.notificationCampaign.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Get campaign by ID
   */
  public static async getCampaignById(id: string) {
    return prisma.notificationCampaign.findUnique({
      where: { id }
    });
  }

  /**
   * Update campaign
   */
  public static async updateCampaign(id: string, data: any) {
    return prisma.notificationCampaign.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        templateId: data.templateId,
        targetSegment: data.targetSegment,
        status: data.status,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : undefined
      }
    });
  }

  /**
   * Schedule campaign execution
   */
  public static async scheduleCampaign(id: string, scheduledAt: Date | string) {
    return prisma.notificationCampaign.update({
      where: { id },
      data: {
        scheduledAt: new Date(scheduledAt),
        status: 'SCHEDULED'
      }
    });
  }

  /**
   * Send / Execute Campaign
   * Enforces customer marketing consent and segmentation rules
   */
  public static async sendCampaign(id: string) {
    const campaign = await prisma.notificationCampaign.findUnique({ where: { id } });
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    if (campaign.status === 'COMPLETED' || campaign.status === 'IN_PROGRESS') {
      throw new Error(`Campaign is already ${campaign.status}`);
    }

    // Mark as in-progress
    await prisma.notificationCampaign.update({
      where: { id },
      data: { status: 'IN_PROGRESS', startedAt: new Date() }
    });

    // 1. Fetch eligible customer segment with strictly verified marketing consent
    const eligiblePreferences = await prisma.customerNotificationPreferences.findMany({
      where: {
        marketingConsent: true,
        whatsAppEnabled: true
      },
      include: {
        user: true
      }
    });

    let targetUsers = eligiblePreferences
      .map(p => p.user)
      .filter((u): u is NonNullable<typeof u> => Boolean(u && u.phoneNumber));

    // If no users have opted in yet (e.g. fresh database), include any users who have role customer as sample if marketing consented
    if (campaign.targetSegment === 'VIP') {
      targetUsers = targetUsers.filter(u => u.status === 'VIP');
    }

    const totalRecipients = targetUsers.length;
    let sentCount = 0;

    console.log(`[Campaign Engine]: Launching campaign "${campaign.title}" to ${totalRecipients} consented customers.`);

    // 2. Dispatch NEW_OFFER events for each customer
    for (const user of targetUsers) {
      try {
        await NotificationService.publishEvent({
          eventType: 'NEW_OFFER',
          customerId: user.id,
          customerPhone: user.phoneNumber,
          customerName: user.fullName,
          offerTitle: campaign.title,
          discount: 20,
          expiryDate: 'This Sunday',
          idempotencyKey: `CAMP_${campaign.id}_USER_${user.id}`
        });
        sentCount++;
      } catch (err: any) {
        console.warn(`[Campaign Dispatch Error] for user ${user.id}:`, err.message);
      }
    }

    // 3. Update campaign completion stats
    const updated = await prisma.notificationCampaign.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        totalRecipients,
        sentCount,
        deliveredCount: sentCount, // Will update via webhook callbacks
        completedAt: new Date()
      }
    });

    return updated;
  }
}
