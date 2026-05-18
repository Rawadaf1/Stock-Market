import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface AuthBody {
  email?: string;
}

interface EmailThrottleRequest {
  body?: AuthBody;
  ip?: string;
  path: string;
}

interface RequestWindow {
  count: number;
  resetAt: number;
}

@Injectable()
export class EmailThrottleGuard implements CanActivate {
  private static readonly attempts = new Map<string, RequestWindow>();

  constructor(private config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<EmailThrottleRequest>();
    const email = request.body?.email?.toLowerCase();

    if (!email) {
      return true;
    }

    const ttlMs = Number(this.config.getOrThrow<string>('THROTTLE_TTL')) * 1000;
    const limit = Number(this.config.getOrThrow<string>('THROTTLE_LIMIT'));
    const key = `${request.ip ?? 'unknown'}:${email}:${request.path}`;
    const now = Date.now();
    const current = EmailThrottleGuard.attempts.get(key);

    if (!current || current.resetAt <= now) {
      EmailThrottleGuard.attempts.set(key, { count: 1, resetAt: now + ttlMs });
      return true;
    }

    if (current.count >= limit) {
      throw new HttpException(
        'Too many attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    current.count += 1;
    return true;
  }
}
