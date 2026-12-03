import { Queue, QueueEvents } from 'bullmq';
import Redis from 'ioredis';
import { config } from '../config';
import { NotificationEventPayload } from '../modules/notifications/notification.types';

export const NOTIFICATION_QUEUE_NAME = 'mathira-notification-queue';

let redisClient: Redis | null = null;
let notificationQueue: Queue<NotificationEventPayload> | null = null;
let queueEvents: QueueEvents | null = null;
let isRedisAvailable = false;

try {
  redisClient = new Redis(config.redis.url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: (times) => {
      if (times > 3) {
        // Stop retrying aggressively if Redis isn't running locally
        return null;
      }
      return Math.min(times * 1000, 3000);
    }
  });

  redisClient.on('connect', () => {
    isRedisAvailable = true;
    console.log('[Notification Queue]: Connected to Redis successfully.');
  });

  redisClient.on('error', (err) => {
    isRedisAvailable = false;
    // Keep it as a gentle warning so developer experience is smooth
    // console.warn('[Notification Queue]: Redis offline or unreachable. Using graceful asynchronous dispatcher.');
  });

  notificationQueue = new Queue<NotificationEventPayload>(NOTIFICATION_QUEUE_NAME, {
    connection: redisClient as any,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000
      },
      removeOnComplete: true,
      removeOnFail: false
    }
  });

  notificationQueue.on('error', () => {
    isRedisAvailable = false;
  });

  queueEvents = new QueueEvents(NOTIFICATION_QUEUE_NAME, { connection: redisClient as any });
  queueEvents.on('error', () => {
    isRedisAvailable = false;
  });
} catch (err: any) {
  console.warn('[Notification Queue Init]: Running in resilient direct mode without external Redis server.');
}

export class NotificationQueueService {
  /**
   * Check if BullMQ with Redis is active
   */
  public static isQueueActive(): boolean {
    return isRedisAvailable && notificationQueue !== null;
  }

  /**
   * Enqueue a notification event job
   */
  public static async enqueue(
    payload: NotificationEventPayload,
    options?: { delayMs?: number; jobId?: string }
  ): Promise<{ enqueued: boolean; jobId?: string; mode: 'BULLMQ' | 'DIRECT' }> {
    if (this.isQueueActive() && notificationQueue) {
      try {
        const job = await notificationQueue.add(payload.eventType, payload, {
          delay: options?.delayMs || 0,
          jobId: options?.jobId || payload.idempotencyKey || undefined
        });
        return { enqueued: true, jobId: job.id, mode: 'BULLMQ' };
      } catch (err: any) {
        console.warn('[Notification Queue]: Failed enqueuing job, falling back to direct dispatcher:', err.message);
      }
    }

    // Direct asynchronous execution fallback
    setImmediate(async () => {
      try {
        const { NotificationWorker } = await import('../workers/notification.worker');
        await NotificationWorker.processDirectly(payload);
      } catch (err: any) {
        console.error('[Notification Queue Direct Fallback Error]:', err.message);
      }
    });

    return { enqueued: true, jobId: `direct_${Date.now()}`, mode: 'DIRECT' };
  }
}

export { notificationQueue, redisClient };
