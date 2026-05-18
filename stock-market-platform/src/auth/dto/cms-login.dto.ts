import { IsEmail, IsString, IsNotEmpty } from 'class-validator';

export class CmsLoginDto {
  @IsEmail()
  declare email: string;

  @IsString()
  @IsNotEmpty()
  declare password: string;
}
