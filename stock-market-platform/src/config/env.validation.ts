import { plainToInstance } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  MinLength,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsNumberString()
  declare PORT: string;

  @IsIn(['development', 'test', 'production'])
  declare NODE_ENV: string;

  @IsNumberString()
  declare MONGODB_PORT: string;

  @IsNumberString()
  declare ZOOKEEPER_PORT: string;

  @IsNumberString()
  declare KAFKA_PORT: string;

  @IsNumberString()
  declare KAFKA_INTERNAL_PORT: string;

  @IsString()
  @IsNotEmpty()
  declare MONGODB_URI: string;

  @IsString()
  @IsNotEmpty()
  declare MONGODB_DOCKER_URI: string;

  @IsNumberString()
  @IsOptional()
  declare MONGODB_MAX_POOL_SIZE?: string;

  @IsString()
  @MinLength(32)
  declare JWT_SECRET: string;

  @IsString()
  @IsNotEmpty()
  declare JWT_EXPIRES_IN: string;

  @IsString()
  @IsNotEmpty()
  declare KAFKA_BROKERS: string;

  @IsString()
  @IsNotEmpty()
  declare KAFKA_DOCKER_BROKERS: string;

  @IsNumberString()
  @IsOptional()
  declare KAFKA_PUBLISH_TIMEOUT_MS?: string;

  @IsString()
  @IsNotEmpty()
  declare MAIL_HOST: string;

  @IsNumberString()
  declare MAIL_PORT: string;

  @IsString()
  @IsNotEmpty()
  declare MAIL_USER: string;

  @IsString()
  @IsNotEmpty()
  declare MAIL_PASS: string;

  @IsString()
  @IsNotEmpty()
  declare MAIL_FROM: string;

  @IsNumberString()
  declare OTP_EXPIRES_MINUTES: string;

  @IsNumberString()
  declare WITHDRAWAL_HOLD_HOURS: string;

  @IsNumberString()
  declare THROTTLE_TTL: string;

  @IsNumberString()
  declare THROTTLE_LIMIT: string;

  @IsString()
  @IsOptional()
  declare REQUEST_BODY_LIMIT?: string;

  @IsNumberString()
  @IsOptional()
  declare REQUEST_TIMEOUT_MS?: string;

  @IsNumberString()
  @IsOptional()
  declare ANALYTICS_MAX_TIME_MS?: string;

  @IsEmail()
  declare ADMIN_EMAIL: string;

  @IsString()
  @MinLength(12)
  declare ADMIN_DEFAULT_PASSWORD: string;

  @IsString()
  @MinLength(24)
  declare PAYMENT_SIMULATOR_SECRET: string;

  @IsNumberString()
  @IsOptional()
  declare NEGATIVE_BALANCE_ALERT_REFRESH_HOUR?: string;
}

export function validateEnvironment(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    const messages = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .filter(Boolean)
      .join('; ');

    throw new Error(`Invalid environment configuration: ${messages}`);
  }

  return config;
}
