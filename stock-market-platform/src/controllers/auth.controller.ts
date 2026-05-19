import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from '../services/auth.service';
import {
  RegisterDto,
  VerifyOtpDto,
  SetPasswordDto,
  LoginDto,
  CmsLoginDto,
  ResendOtpDto,
} from '../dto/auth/auth.dto';
import { EmailThrottleGuard } from '../guards/email-throttle.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(ThrottlerGuard, EmailThrottleGuard)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('verify-otp')
  @UseGuards(ThrottlerGuard, EmailThrottleGuard)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Post('set-password')
  setPassword(@Body() dto: SetPasswordDto) {
    return this.authService.setPassword(dto);
  }

  @Post('login')
  @UseGuards(ThrottlerGuard, EmailThrottleGuard)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('cms/login')
  cmsLogin(@Body() dto: CmsLoginDto) {
    return this.authService.cmsLogin(dto);
  }

  @Post('resend-otp')
  @UseGuards(ThrottlerGuard, EmailThrottleGuard)
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto.email);
  }
}
