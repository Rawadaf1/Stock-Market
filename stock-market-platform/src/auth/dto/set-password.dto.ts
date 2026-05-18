import { IsEmail, IsString, MinLength } from 'class-validator';

export class SetPasswordDto {
  @IsEmail()
  declare email: string;

  @IsString()
  @MinLength(8)
  declare password: string;
}
