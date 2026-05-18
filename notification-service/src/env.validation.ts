export function validateEnvironment(config: Record<string, unknown>) {
  const required = [
    'KAFKA_BROKERS',
    'NOTIFICATION_KAFKA_CLIENT_ID',
    'NOTIFICATION_KAFKA_CONSUMER_GROUP_ID',
    'MAIL_HOST',
    'MAIL_PORT',
    'MAIL_USER',
    'MAIL_PASS',
    'MAIL_FROM',
    'OTP_EXPIRES_MINUTES',
  ];
  const missing = required.filter((key) => typeof config[key] !== 'string' || config[key] === '');

  if (missing.length > 0) {
    throw new Error(`Invalid notification environment configuration: missing ${missing.join(', ')}`);
  }

  if (!/^\d+$/.test(String(config['MAIL_PORT']))) {
    throw new Error('Invalid notification environment configuration: MAIL_PORT must be numeric');
  }

  if (!/^\d+$/.test(String(config['OTP_EXPIRES_MINUTES']))) {
    throw new Error(
      'Invalid notification environment configuration: OTP_EXPIRES_MINUTES must be numeric',
    );
  }

  return config;
}
