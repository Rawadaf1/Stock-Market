import { IsEmail, IsString, IsDateString, IsNotEmpty } from 'class-validator';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  declare fullName: string;

  @IsEmail()
  declare email: string;

  @IsString()
  @IsNotEmpty()
  declare nationalId: string;

  @IsDateString()
  declare dateOfBirth: string;
}
