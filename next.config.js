/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      '@prisma/client',
      'prisma',
      'pg',
      'pg-copy-streams',
      '@aws-sdk/client-ses',
      '@aws-sdk/client-pinpoint-sms-voice-v2',
      '@modelcontextprotocol/server',
    ],
  },
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: process.env.JWT_SECRET,
    APP_PUBLIC_URL: process.env.APP_PUBLIC_URL,
    APP_AWS_REGION: process.env.APP_AWS_REGION,
    APP_AWS_ACCESS_KEY_ID: process.env.APP_AWS_ACCESS_KEY_ID,
    APP_AWS_SECRET_ACCESS_KEY: process.env.APP_AWS_SECRET_ACCESS_KEY,
    APP_AWS_S3_BUCKET: process.env.APP_AWS_S3_BUCKET,
    APP_AWS_SES_FROM_EMAIL: process.env.APP_AWS_SES_FROM_EMAIL,
    APP_AWS_SMS_ORIGINATION_IDENTITY: process.env.APP_AWS_SMS_ORIGINATION_IDENTITY,
  },
}

module.exports = nextConfig
