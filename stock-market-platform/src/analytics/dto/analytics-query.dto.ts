import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { MAX_PAGE_LIMIT } from '../../util';

export class TradingVolumeQueryDto {
  @IsMongoId()
  declare stock_id: string;

  @IsIn(['day', 'month'])
  declare granularity: 'day' | 'month';

  @IsDateString()
  declare from: string;

  @IsDateString()
  declare to: string;
}

export class TopStocksQueryDto extends PaginationQueryDto {}

export class ActiveMembersQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  @IsOptional()
  declare days?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_LIMIT)
  @IsOptional()
  declare limit?: number;
}
