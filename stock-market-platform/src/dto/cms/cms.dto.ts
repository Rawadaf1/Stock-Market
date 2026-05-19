import { IsEmail, IsString, IsNotEmpty, IsEnum } from 'class-validator';
import { CmsRole } from '../../types/index';

export class CreateCmsUserDto {
  @IsEmail()
  declare email: string;

  @IsString()
  @IsNotEmpty()
  declare fullName: string;

  @IsEnum(CmsRole)
  declare role: CmsRole;
}
