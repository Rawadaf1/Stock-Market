import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class StockQueryDto extends PaginationQueryDto {
  @IsString()
  @MaxLength(80)
  @IsOptional()
  declare sector?: string;

  @IsString()
  @MaxLength(100)
  @IsOptional()
  declare search?: string;
}

export class PriceHistoryQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  @IsOptional()
  declare days?: number;
}
