import { Worker, Job } from 'bullmq';
import { redisClient, NOTIFICATION_QUEUE_NAME } from '../queues/notification.queue';
import { NotificationEventPayload } from '../modules/notifications/notification.types';

export class NotificationWorker {
  private static worker: Worker<NotificationEventPayload> | null = null;

  public static init() {
    if (!redisClient) return;

    try {
      this.worker = new Worker<NotificationEventPayload>(
        NOTIFICATION_QUEUE_NAME,
        async (job: Job<NotificationEventPayload>) => {
          console.log(`[BullMQ Worker]: Processing notification job ${job.id} [${job.name}] (Attempt ${job.attemptsMade + 1})`);
          return await this.executeJob(job.data);
        },
        {
          connection: redisClient as any,
          concurrency: 5
        }
      );

      this.worker.on('completed', (job) => {
        console.log(`[BullMQ Worker]: Job ${job.id} completed successfully.`);
      });

      this.worker.on('failed', (job, err) => {
        console.error(`[BullMQ Worker]: Job ${job?.id} failed:`, err.message);
      });

      this.worker.on('error', (err) => {
        // Handle worker connection errors gracefully when Redis is offline
      });
    } catch (err: any) {
      console.warn('[BullMQ Worker Init]: Worker initialization deferred.');
    }
  }

  /**
   * Process a notification job either through BullMQ or directly
   */
  public static async executeJob(payload: NotificationEventPayload) {
    const { NotificationService } = await import('../modules/notifications/notification.service');
    return await NotificationService.processNotificationJob(payload);
  }

  /**
   * Direct asynchronous processor (when Redis is offline or for instant dispatches)
   */
  public static async processDirectly(payload: NotificationEventPayload) {
    return await this.executeJob(payload);
  }
}
