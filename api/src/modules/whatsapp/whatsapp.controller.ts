import { Request, Response } from 'express';
import { WhatsAppService } from './whatsapp.service';
import { config } from '../../config';

export class WhatsAppController {
  /**
   * Get Twilio WhatsApp connection & sender configuration status
   */
  public static async getStatus(req: Request, res: Response) {
    try {
      const { accountSid, whatsappFrom, isSandbox, statusCallbackUrl } = config.twilio;
      const hasSid = Boolean(accountSid && !accountSid.includes('change_this'));

      return res.json({
        success: true,
        data: {
          provider: 'Twilio WhatsApp Business API',
          mode: isSandbox ? 'SANDBOX' : 'PRODUCTION',
          senderNumber: whatsappFrom,
          statusCallbackUrl: statusCallbackUrl || 'Not configured',
          isConfigured: hasSid,
          sandboxNotice: isSandbox
            ? 'Running in Twilio Sandbox mode. Messages can be received by numbers that joined the sandbox.'
            : 'Running with Verified Production Mathira WhatsApp Sender.'
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  /**
   * Send a test WhatsApp message
   */
  public static async sendTestMessage(req: Request, res: Response) {
    try {
      const { phoneNumber, message } = req.body;
      if (!phoneNumber || !message) {
        return res.status(400).json({
          success: false,
          message: 'phoneNumber and message are required.'
        });
      }

      const result = await WhatsAppService.sendMessage({
        to: phoneNumber,
        body: message
      });

      return res.json({
        success: result.success,
        data: result
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
}
