import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export const config = {
  port: process.env.PORT || 5050,
  jwtSecret: process.env.JWT_SECRET || 'agriflow_organic_secret_2026',
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    whatsappFrom: process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886',
    statusCallbackUrl: process.env.TWILIO_STATUS_CALLBACK_URL || '',
    isSandbox: (process.env.TWILIO_WHATSAPP_FROM || '').includes('+14155238886') || !process.env.TWILIO_ACCOUNT_SID || process.env.TWILIO_ACCOUNT_SID.includes('change_this')
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379'
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || 'bbdmypjc',
    apiKey: process.env.CLOUDINARY_API_KEY || '755222413141583',
    apiSecret: process.env.CLOUDINARY_API_SECRET || 'vVwB-Gy4ncfN0tmRSXWKAbPCBYQ'
  }
};

export default config;
