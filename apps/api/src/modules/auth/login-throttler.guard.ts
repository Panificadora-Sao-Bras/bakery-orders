import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Brute-force protection for the login: counts attempts PER LOGIN NAME (not per IP, because
 * behind the hosting proxy every user shares the same address). After too many attempts the
 * account is blocked for a few minutes, whatever the IP.
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const body = (req.body ?? {}) as { login?: unknown };
    const login =
      typeof body.login === 'string' ? body.login.trim().toLowerCase().slice(0, 64) : '';
    return `login:${login || String(req.ip)}`;
  }

  protected override async throwThrottlingException(): Promise<void> {
    throw new HttpException(
      'Muitas tentativas de login. Aguarde alguns minutos e tente de novo.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
