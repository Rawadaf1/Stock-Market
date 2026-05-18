import { IsIn, IsOptional, IsString } from 'class-validator';

export class ReviewWithdrawalDto {
  @IsIn(['approved', 'rejected'])
  declare action: 'approved' | 'rejected';

  @IsString()
  @IsOptional()
  declare note?: string;
}
