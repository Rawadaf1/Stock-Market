export function validateEnvironment(config: Record<string, unknown>) {
  const required = ['KAFKA_BROKERS', 'MAIL_HOST', 'MAIL_PORT', 'MAIL_USER', 'MAIL_PASS', 'MAIL_FROM'];
  const missing = required.filter((key) => typeof config[key] !== 'string' || config[key] === '');

  if (missing.length > 0) {
    throw new Error(`Invalid notification environment configuration: missing ${missing.join(', ')}`);
  }

  if (!/^\d+$/.test(String(config['MAIL_PORT']))) {
    throw new Error('Invalid notification environment configuration: MAIL_PORT must be numeric');
  }

  return config;
}
