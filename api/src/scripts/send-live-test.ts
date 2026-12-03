import { WhatsAppService } from '../modules/whatsapp/whatsapp.service';
import { NotificationService } from '../modules/notifications/notification.service';
import { NotificationRepository } from '../modules/notifications/notification.repository';
import { prisma } from '../config/db';

async function main() {
  const targetPhone = process.argv[2] || process.env.TEST_PHONE;

  if (!targetPhone) {
    console.log('\n❌ Please provide your phone number!');
    console.log('Usage: npm run send:whatsapp <your_10_digit_phone>');
    console.log('Example: npm run send:whatsapp 9876543210\n');
    process.exit(1);
  }

  console.log(`\n🌱 [Mathira Organic Farming] Sending Real-Time WhatsApp Test...`);
  console.log(`📱 Recipient Phone: ${targetPhone}`);

  await NotificationRepository.seedDefaultTemplates();

  // Test 1: Order Confirmation Real-time Template Dispatch
  const result = await NotificationService.publishEvent({
    eventType: 'ORDER_CONFIRMED',
    customerPhone: targetPhone,
    customerName: 'Mathira Customer',
    orderNumber: `ORD-${Date.now().toString().slice(-5)}`,
    amount: '650',
    deliveryTime: '06:30 AM',
    idempotencyKey: `MANUAL_LIVE_TEST_${Date.now()}`
  });

  console.log('Result:', result);
  console.log('\n✔ If your Auth Token is set and you sent the join code to +14155238886, check your WhatsApp now!\n');

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('Error:', e);
  await prisma.$disconnect();
  process.exit(1);
});
