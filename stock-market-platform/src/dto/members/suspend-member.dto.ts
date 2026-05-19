import { IsString, IsNotEmpty } from 'class-validator';

export class SuspendMemberDto {
  @IsString()
  @IsNotEmpty()
  declare reason: string;
}
