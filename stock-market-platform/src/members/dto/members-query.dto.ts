import { IsString, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { MemberStatus } from '../../types';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class MembersQueryDto extends PaginationQueryDto {
  @IsEnum(MemberStatus)
  @IsOptional()
  declare status?: MemberStatus;

  @IsString()
  @MaxLength(100)
  @IsOptional()
  declare search?: string;
}
