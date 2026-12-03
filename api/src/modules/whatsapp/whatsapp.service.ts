import twilio from 'twilio';
import { config } from '../../config';
import { NotificationTemplateDTO, SendWhatsAppResult } from '../notifications/notification.types';

export class WhatsAppService {
  private static twilioClient: twilio.Twilio | null = null;
  private static cachedSid: string = '';
  private static cachedToken: string = '';

  /**
   * Initialize or retrieve Twilio Client
   */
  private static getClient(): twilio.Twilio | null {
    const accountSid = process.env.TWILIO_ACCOUNT_SID || config.twilio.accountSid;
    const authToken = process.env.TWILIO_AUTH_TOKEN || config.twilio.authToken;

    if (this.twilioClient && this.cachedSid === accountSid && this.cachedToken === authToken) {
      return this.twilioClient;
    }

    if (accountSid && authToken && !accountSid.includes('change_this') && !authToken.includes('change_this') && accountSid.startsWith('AC')) {
      try {
        this.twilioClient = twilio(accountSid, authToken);
        this.cachedSid = accountSid;
        this.cachedToken = authToken;
        console.log('[Twilio WhatsApp]: Initialized Twilio Client successfully with active credentials.');
      } catch (err: any) {
        console.warn('[Twilio WhatsApp]: Could not initialize Twilio client:', err.message);
      }
    }
    return this.twilioClient;
  }

  /**
   * Convert customer phone number to strict E.164 format with 'whatsapp:' prefix
   */
  public static formatE164(phone: string): { e164: string; twilioWhatsAppAddress: string } {
    let clean = String(phone || '').replace(/[^0-9+]/g, '');

    if (clean.startsWith('+')) {
      // Already has country code
      return {
        e164: clean,
        twilioWhatsAppAddress: `whatsapp:${clean}`
      };
    }

    // Remove leading zeros
    while (clean.startsWith('0')) {
      clean = clean.substring(1);
    }

    // If 10 digits (India standard), prepend +91
    if (clean.length === 10) {
      const e164 = `+91${clean}`;
      return {
        e164,
        twilioWhatsAppAddress: `whatsapp:${e164}`
      };
    }

    // If 12 digits starting with 91
    if (clean.length === 12 && clean.startsWith('91')) {
      const e164 = `+${clean}`;
      return {
        e164,
        twilioWhatsAppAddress: `whatsapp:${e164}`
      };
    }

    const e164 = `+${clean}`;
    return {
      e164,
      twilioWhatsAppAddress: `whatsapp:${e164}`
    };
  }

  /**
   * Render dynamic variables into template text
   */
  public static renderTemplate(templateContent: string, variables: Record<string, any>): string {
    let rendered = templateContent;
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
      rendered = rendered.replace(regex, String(value ?? ''));
    }
    return rendered;
  }

  /**
   * Send WhatsApp message via Twilio API
   */
  public static async sendMessage(params: {
    to: string;
    body: string;
    statusCallback?: string;
  }): Promise<SendWhatsAppResult> {
    const { e164, twilioWhatsAppAddress } = this.formatE164(params.to);
    const fromAddress = config.twilio.whatsappFrom.startsWith('whatsapp:')
      ? config.twilio.whatsappFrom
      : `whatsapp:${config.twilio.whatsappFrom}`;
    const callbackUrl = params.statusCallback || config.twilio.statusCallbackUrl || undefined;

    const client = this.getClient();

    if (!client) {
      // Sandbox / Simulation Mode
      const simulatedSid = `SM_simulated_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
      console.log(`\n💬 ================= [TWILIO WHATSAPP SIMULATION] =================`);
      console.log(`From:    ${fromAddress}`);
      console.log(`To:      ${twilioWhatsAppAddress} (${e164})`);
      console.log(`Sid:     ${simulatedSid}`);
      console.log(`Message:\n${params.body}`);
      console.log(`==================================================================\n`);

      return {
        success: true,
        messageSid: simulatedSid,
        status: 'QUEUED',
        isSimulated: true,
        rawResponse: { sid: simulatedSid, to: twilioWhatsAppAddress, from: fromAddress, status: 'queued' }
      };
    }

    try {
      const messageOptions: any = {
        from: fromAddress,
        to: twilioWhatsAppAddress,
        body: params.body
      };

      if (callbackUrl && !callbackUrl.includes('localhost')) {
        messageOptions.statusCallback = callbackUrl;
      }

      const response = await client.messages.create(messageOptions);

      console.log(`\n================== 💬 [TWILIO WHATSAPP DISPATCHED] ==================`);
      console.log(`To:        ${twilioWhatsAppAddress} (${e164})`);
      console.log(`From:      ${fromAddress}`);
      console.log(`Twilio SID:${response.sid}`);
      console.log(`Status:    ${response.status}`);
      console.log(`------------------------ [MESSAGE CONTENT] -------------------------`);
      console.log(params.body);
      console.log(`====================================================================\n`);

      return {
        success: true,
        messageSid: response.sid,
        status: (response.status?.toUpperCase() as any) || 'SENT',
        isSimulated: false,
        rawResponse: response
      };
    } catch (err: any) {
      console.error(`[Twilio WhatsApp Error] Failed sending to ${twilioWhatsAppAddress}:`, err.message);
      return {
        success: false,
        status: 'FAILED',
        isSimulated: false,
        errorMessage: err.message,
        rawResponse: err
      };
    }
  }

  /**
   * Validate incoming Twilio Webhook signature for security
   */
  public static validateWebhookSignature(
    signature: string,
    url: string,
    params: Record<string, any>
  ): boolean {
    const { authToken } = config.twilio;
    if (!authToken || authToken.includes('change_this')) {
      // In development or when token is not yet configured, allow inspection
      return true;
    }

    try {
      return twilio.validateRequest(authToken, signature, url, params);
    } catch (err: any) {
      console.warn('[Twilio Webhook Validation Error]:', err.message);
      return false;
    }
  }
}
