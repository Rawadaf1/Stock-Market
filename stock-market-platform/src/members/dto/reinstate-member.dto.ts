import { IsNotEmpty, IsString } from 'class-validator';

export class ReinstateMemberDto {
  @IsString()
  @IsNotEmpty()
  declare reason: string;
}
