import { IsEmail, IsString, IsNotEmpty } from 'class-validator';

export class VerifyOtpDto {
  @IsEmail()
  declare email: string;

  @IsString()
  @IsNotEmpty()
  declare otp: string;
}
