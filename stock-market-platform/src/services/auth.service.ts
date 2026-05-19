import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { Member, MemberDocument } from '../schemas/members/member.schema';
import { CmsUser, CmsUserDocument } from '../schemas/cms/cms-user.schema';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { generateOtp, isOtpExpired, isAtLeast18 } from '../utils/index';
import { JwtPayload, UserRole, MemberStatus } from '../types/index';
import {
  RegisterDto,
  VerifyOtpDto,
  SetPasswordDto,
  LoginDto,
  CmsLoginDto,
} from '../dto/auth/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Member.name) private memberModel: Model<MemberDocument>,
    @InjectModel(CmsUser.name) private cmsUserModel: Model<CmsUserDocument>,
    private jwtService: JwtService,
    private config: ConfigService,
    private notifications: KafkaProducerService,
  ) {}

  private getOtpExpiresMinutes(): number {
    const expiresMinutes = Number(this.config.getOrThrow<string>('OTP_EXPIRES_MINUTES'));

    if (!Number.isFinite(expiresMinutes) || expiresMinutes <= 0) {
      throw new Error('OTP_EXPIRES_MINUTES must be a positive number');
    }

    return expiresMinutes;
  }

  private isMemberOtpExpired(member: MemberDocument): boolean {
    return !member.otpCreatedAt || isOtpExpired(member.otpCreatedAt, this.getOtpExpiresMinutes());
  }

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const dob = new Date(dto.dateOfBirth);
    const email = dto.email.toLowerCase();
    const memberIdentityQuery = {
      $or: [{ email }, { nationalId: dto.nationalId }],
    };

    if (!isAtLeast18(dob)) {
      throw new BadRequestException('You must be at least 18 years old to register');
    }

    const verifiedMember = await this.memberModel.findOne({
      ...memberIdentityQuery,
      isEmailVerified: true,
    });

    if (verifiedMember) {
      throw new ConflictException('Email or National ID already registered');
    }

    const existing = await this.memberModel.findOne(memberIdentityQuery);
    const otp = generateOtp();
    const otpCreatedAt = new Date();

    if (existing) {
      if (!this.isMemberOtpExpired(existing)) {
        throw new ConflictException(
          'Registration already pending. Please verify OTP or request resend OTP.',
        );
      }

      await this.memberModel.findByIdAndUpdate(existing._id, {
        fullName: dto.fullName,
        email,
        nationalId: dto.nationalId,
        dateOfBirth: dob,
        otp,
        otpCreatedAt,
      });

      await this.notifications.sendOtp({ email, otp });

      return { message: 'Registration initiated. Please verify your email with the OTP sent.' };
    }

    await this.memberModel.create({
      fullName: dto.fullName,
      email,
      nationalId: dto.nationalId,
      dateOfBirth: dob,
      otp,
      otpCreatedAt,
    });

    await this.notifications.sendOtp({ email, otp });

    return { message: 'Registration initiated. Please verify your email with the OTP sent.' };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ message: string }> {
    const member = await this.memberModel.findOne({ email: dto.email.toLowerCase() });

    if (!member) {
      throw new BadRequestException('Member not found');
    }

    if (member.isEmailVerified) {
      throw new BadRequestException('Email already verified');
    }

    if (member.otp !== dto.otp) {
      throw new BadRequestException('Invalid OTP');
    }

    if (this.isMemberOtpExpired(member)) {
      throw new BadRequestException('OTP has expired. Please request a new one.');
    }

    await this.memberModel.findByIdAndUpdate(member._id, {
      isEmailVerified: true,
      otp: null,
      otpCreatedAt: null,
    });

    return { message: 'Email verified. Please set your password.' };
  }

  async setPassword(dto: SetPasswordDto): Promise<{ message: string }> {
    const member = await this.memberModel.findOne({ email: dto.email.toLowerCase() });

    if (!member || !member.isEmailVerified) {
      throw new BadRequestException('Email not verified');
    }

    if (member.password) {
      throw new BadRequestException('Password already set');
    }

    const hashed = await bcrypt.hash(dto.password, 10);

    await this.memberModel.findByIdAndUpdate(member._id, { password: hashed });

    return { message: 'Password set successfully. You can now login.' };
  }

  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    const member = await this.memberModel.findOne({ email: dto.email.toLowerCase() });

    if (!member || !member.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!member.isEmailVerified) {
      throw new UnauthorizedException('Please verify your email first');
    }

    if (member.status === MemberStatus.SUSPENDED) {
      throw new UnauthorizedException('Your account has been suspended');
    }

    const valid = await bcrypt.compare(dto.password, member.password);

    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = {
      sub: (member._id as unknown as string).toString(),
      email: member.email,
      role: UserRole.MEMBER,
      isCms: false,
    };

    return { accessToken: this.jwtService.sign(payload) };
  }

  async cmsLogin(dto: CmsLoginDto): Promise<{ accessToken: string }> {
    const cmsUser = await this.cmsUserModel.findOne({ email: dto.email.toLowerCase() });

    if (!cmsUser || !cmsUser.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, cmsUser.password);

    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = {
      sub: (cmsUser._id as unknown as string).toString(),
      email: cmsUser.email,
      role: cmsUser.role,
      isCms: true,
    };

    return { accessToken: this.jwtService.sign(payload) };
  }

  async resendOtp(email: string): Promise<{ message: string }> {
    const member = await this.memberModel.findOne({ email: email.toLowerCase() });

    if (!member) throw new BadRequestException('Member not found');
    if (member.isEmailVerified) throw new BadRequestException('Already verified');

    const otp = generateOtp();

    await this.memberModel.findByIdAndUpdate(member._id, {
      otp,
      otpCreatedAt: new Date(),
    });

    await this.notifications.sendOtp({ email, otp });

    return { message: 'New OTP sent to your email.' };
  }
}
