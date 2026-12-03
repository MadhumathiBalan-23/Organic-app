import { prisma } from '../config/db';

async function main() {
  console.log('\n====================================================================');
  console.log('       📋 MATHIRA WHATSAPP NOTIFICATION HISTORY (TERMINAL VIEW)');
  console.log('====================================================================\n');

  const history = await prisma.notificationHistory.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10
  });

  if (history.length === 0) {
    console.log('No notification records found in database.');
  } else {
    history.forEach((item, index) => {
      console.log(`[#${index + 1}] Event: ${item.eventType} | Status: ${item.status}`);
      console.log(`    Recipient:   ${item.recipient}`);
      console.log(`    Twilio SID:  ${item.providerMessageId || 'N/A'}`);
      console.log(`    Sent At:     ${item.createdAt ? new Date(item.createdAt).toLocaleString() : 'N/A'}`);
      console.log(`    Content:`);
      console.log(`    ----------------------------------------------------------------`);
      const indented = item.messageContent.split('\n').map(l => `    ${l}`).join('\n');
      console.log(indented);
      console.log(`    ----------------------------------------------------------------\n`);
    });
  }

  console.log('====================================================================\n');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error('Error fetching history:', e);
  await prisma.$disconnect();
  process.exit(1);
});
