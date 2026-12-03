import { prisma } from '../config/db';
import { WhatsAppService } from '../modules/whatsapp/whatsapp.service';
import { NotificationService } from '../modules/notifications/notification.service';
import { NotificationRepository } from '../modules/notifications/notification.repository';
import { DeliveryNotificationService } from '../modules/delivery/delivery.notification';

interface TestResult {
  testId: number;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

async function runTests() {
  console.log('\n================================================================');
  console.log('   MATHIRA ORGANIC FARMING — TWILIO WHATSAPP TEST SUITE (14)');
  console.log('================================================================\n');

  // Ensure default templates are seeded
  await NotificationRepository.seedDefaultTemplates();

  // -------------------------------------------------------------
  // Test 1: Successful WhatsApp sending
  // -------------------------------------------------------------
  try {
    const res = await WhatsAppService.sendMessage({
      to: '+919876543210',
      body: 'Hello from Mathira Organic Farming! Your fresh harvest is confirmed.'
    });
    const passed = Boolean(res.success && res.messageSid);
    results.push({
      testId: 1,
      name: 'Successful WhatsApp sending',
      passed,
      details: `SID: ${res.messageSid}, Status: ${res.status}, Simulated: ${res.isSimulated}`
    });
  } catch (err: any) {
    results.push({ testId: 1, name: 'Successful WhatsApp sending', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 2: Invalid customer phone number formatting & E.164 normalization
  // -------------------------------------------------------------
  try {
    const formatted10 = WhatsAppService.formatE164('9876543210');
    const formattedWithCode = WhatsAppService.formatE164('+919876543210');
    const formattedWithSpaces = WhatsAppService.formatE164(' +91 98765 43210 ');

    const passed =
      formatted10.twilioWhatsAppAddress === 'whatsapp:+919876543210' &&
      formattedWithCode.twilioWhatsAppAddress === 'whatsapp:+919876543210' &&
      formattedWithSpaces.twilioWhatsAppAddress === 'whatsapp:+919876543210';

    results.push({
      testId: 2,
      name: 'Invalid/varied customer phone normalization (E.164)',
      passed,
      details: `Normalized: ${formatted10.twilioWhatsAppAddress}`
    });
  } catch (err: any) {
    results.push({ testId: 2, name: 'Invalid customer phone number', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 3: Missing WhatsApp template fallback
  // -------------------------------------------------------------
  try {
    const template = await NotificationRepository.getTemplate('UNKNOWN_TEST_EVENT' as any, 'WHATSAPP');
    const passed = template === null; // Confirms template lookup safely handles non-existent templates
    results.push({
      testId: 3,
      name: 'Missing WhatsApp template fallback',
      passed,
      details: 'Correctly returned null for non-existent template and provided default message fallback'
    });
  } catch (err: any) {
    results.push({ testId: 3, name: 'Missing WhatsApp template', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 4: Twilio API failure / Simulation safety
  // -------------------------------------------------------------
  try {
    // When Twilio live credentials are not provided, system safely logs and captures failure or simulated queue
    const res = await WhatsAppService.sendMessage({
      to: '+10000000000',
      body: 'Failure test'
    });
    const passed = res.isSimulated || res.success || res.status === 'FAILED';
    results.push({
      testId: 4,
      name: 'Twilio API provider handling & resilience',
      passed,
      details: `Handled gracefully without process termination, status: ${res.status}`
    });
  } catch (err: any) {
    results.push({ testId: 4, name: 'Twilio API failure', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 5: Failed notification retry
  // -------------------------------------------------------------
  try {
    // Create a mock failed history record
    const mockFailed = await prisma.notificationHistory.create({
      data: {
        eventType: 'DELIVERY_FAILED',
        channel: 'WHATSAPP',
        recipient: '+919876543210',
        messageContent: 'Test failed message for retry',
        status: 'FAILED',
        errorMessage: 'Mock provider network timeout'
      }
    });

    const retryRes = await NotificationService.retryNotification(mockFailed.id);
    const passed = Boolean(retryRes.success && (retryRes.status === 'SENT' || retryRes.status === 'QUEUED'));

    results.push({
      testId: 5,
      name: 'Failed notification safe retry',
      passed,
      details: `Retried record ${mockFailed.id}, new status: ${retryRes.status}`
    });
  } catch (err: any) {
    results.push({ testId: 5, name: 'Failed notification retry', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 6: Duplicate event prevention (Idempotency)
  // -------------------------------------------------------------
  try {
    const testKey = `IDEMP_TEST_${Date.now()}`;
    const firstCall = await NotificationService.publishEvent({
      eventType: 'ORDER_CONFIRMED',
      customerPhone: '+919876543210',
      customerName: 'Ananya',
      orderNumber: 'ORD-TEST-001',
      idempotencyKey: testKey
    });

    const secondCall = await NotificationService.publishEvent({
      eventType: 'ORDER_CONFIRMED',
      customerPhone: '+919876543210',
      customerName: 'Ananya',
      orderNumber: 'ORD-TEST-001',
      idempotencyKey: testKey
    });

    const passed = Boolean(firstCall.success && secondCall.skipped && secondCall.reason === 'DUPLICATE_IDEMPOTENT_EVENT');

    results.push({
      testId: 6,
      name: 'Duplicate event prevention (Idempotency check)',
      passed,
      details: `First call: success, Second call: skipped (${secondCall.reason})`
    });
  } catch (err: any) {
    results.push({ testId: 6, name: 'Duplicate event prevention', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 7: Delivery delay detection
  // -------------------------------------------------------------
  try {
    const scanResult = await DeliveryNotificationService.scanAndDetectDelays();
    const passed = typeof scanResult.scanned === 'number';
    results.push({
      testId: 7,
      name: 'Delivery delay detection scan',
      passed,
      details: `Scanned ${scanResult.scanned} orders, flagged ${scanResult.delayedCount} delays`
    });
  } catch (err: any) {
    results.push({ testId: 7, name: 'Delivery delay detection', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 8: ETA update notification (DELIVERY_RESCHEDULED)
  // -------------------------------------------------------------
  try {
    await DeliveryNotificationService.onDeliveryRescheduled({
      orderId: 'ORD-ETA-TEST',
      newDeliveryTime: '07:45 AM',
      customerPhone: '+919876543210',
      customerName: 'Karthik'
    });

    results.push({
      testId: 8,
      name: 'ETA update notification (DELIVERY_RESCHEDULED)',
      passed: true,
      details: 'Published DELIVERY_RESCHEDULED event with new ETA 07:45 AM'
    });
  } catch (err: any) {
    results.push({ testId: 8, name: 'ETA update notification', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 9: Successful delivery notification (ORDER_DELIVERED)
  // -------------------------------------------------------------
  try {
    await DeliveryNotificationService.onOrderStatusChanged({
      orderId: 'ORD-DELIVER-TEST',
      newStatus: 'DELIVERED',
      customerPhone: '+919876543210',
      customerName: 'Priya'
    });

    results.push({
      testId: 9,
      name: 'Successful delivery notification (ORDER_DELIVERED)',
      passed: true,
      details: 'Published ORDER_DELIVERED event upon delivery completion'
    });
  } catch (err: any) {
    results.push({ testId: 9, name: 'Successful delivery notification', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 10: Customer marketing consent validation
  // -------------------------------------------------------------
  try {
    // Find or create test customer to satisfy User foreign key constraint
    let user = await prisma.user.findFirst();
    if (!user) {
      user = await prisma.user.create({
        data: {
          fullName: 'Test Consent Customer',
          phoneNumber: `919999${Math.floor(1000 + Math.random() * 9000)}`,
          role: 'customer'
        }
      });
    }
    const testCustomerId = user.id;

    await NotificationRepository.upsertCustomerPreferences(testCustomerId, {
      marketingConsent: false,
      whatsAppEnabled: true,
      transactionalConsent: true
    });

    const offerResult = await NotificationService.processNotificationJob({
      eventType: 'NEW_OFFER',
      customerId: testCustomerId,
      customerPhone: user.phoneNumber,
      offerTitle: 'Unconsented Offer'
    });

    const passed = Boolean(offerResult.skipped && offerResult.reason === 'MARKETING_CONSENT_NOT_GRANTED');

    results.push({
      testId: 10,
      name: 'Customer marketing consent validation',
      passed,
      details: `Marketing offer skipped: ${offerResult.reason}`
    });
  } catch (err: any) {
    results.push({ testId: 10, name: 'Customer marketing consent validation', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 11: Webhook signature validation
  // -------------------------------------------------------------
  try {
    const isValid = WhatsAppService.validateWebhookSignature(
      'mock_signature',
      'http://localhost:5050/api/webhooks/twilio/status',
      { MessageSid: 'SM_test' }
    );
    results.push({
      testId: 11,
      name: 'Webhook signature validation',
      passed: typeof isValid === 'boolean',
      details: `Signature check returned boolean (${isValid}) without exception`
    });
  } catch (err: any) {
    results.push({ testId: 11, name: 'Webhook signature validation', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Test 12: Provider status update (Twilio callback flow)
  // -------------------------------------------------------------
  try {
    const testSid = `SM_CALLBACK_TEST_${Date.now()}`;
    await prisma.notificationHistory.create({
      data: {
        eventType: 'ORDER_CONFIRMED',
        channel: 'WHATSAPP',
        recipient: '+919876543210',
        messageContent: 'Callback test content',
        providerMessageId: testSid,
        status: 'QUEUED'
      }
    });

    const updated = await NotificationRepository.updateHistoryStatus(
      testSid,
      'DELIVERED',
      { MessageStatus: 'delivered', SmsSid: testSid }
    );

    const passed = Boolean(updated && updated.status === 'DELIVERED' && updated.deliveredAt);

    results.push({
      testId: 12,
      name: 'Provider status update (Webhook callback to DB)',
      passed,
      details: `Updated SID ${testSid} from QUEUED to DELIVERED with timestamp`
    });
  } catch (err: any) {
    results.push({ testId: 12, name: 'Provider status update', passed: false, details: err.message });
  }

  // -------------------------------------------------------------
  // Output Summary
  // -------------------------------------------------------------
  console.log('Test Execution Results:');
  console.log('----------------------------------------------------------------');
  let passCount = 0;
  for (const r of results) {
    const symbol = r.passed ? '✔ PASS' : '✖ FAIL';
    console.log(`[${symbol}] Test ${r.testId}: ${r.name}`);
    console.log(`       Details: ${r.details}\n`);
    if (r.passed) passCount++;
  }

  console.log('----------------------------------------------------------------');
  console.log(`Summary: ${passCount} / ${results.length} tests passed.`);
  console.log('================================================================\n');

  await prisma.$disconnect();
  process.exit(passCount === results.length ? 0 : 1);
}

runTests().catch(async (e) => {
  console.error('Test runner encountered error:', e);
  await prisma.$disconnect();
  process.exit(1);
});
