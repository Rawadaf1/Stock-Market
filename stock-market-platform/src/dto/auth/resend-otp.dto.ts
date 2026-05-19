import { IsEmail } from 'class-validator';

export class ResendOtpDto {
  @IsEmail()
  declare email: string;
}
