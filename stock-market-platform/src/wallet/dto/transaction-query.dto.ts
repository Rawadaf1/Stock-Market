import { IsOptional, IsEnum, IsDateString } from 'class-validator';
import { TransactionType } from '../../types';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class TransactionQueryDto extends PaginationQueryDto {
  @IsEnum(TransactionType)
  @IsOptional()
  declare type?: TransactionType;

  @IsDateString()
  @IsOptional()
  declare from?: string;

  @IsDateString()
  @IsOptional()
  declare to?: string;
}
