import { IsString, IsNumber, IsPositive, IsOptional, IsBoolean } from 'class-validator';

export class UpdateStockDto {
  @IsString()
  @IsOptional()
  declare companyName?: string;

  @IsString()
  @IsOptional()
  declare sector?: string;

  @IsNumber()
  @IsPositive()
  @IsOptional()
  declare currentPrice?: number;

  @IsString()
  @IsOptional()
  declare description?: string;

  @IsBoolean()
  @IsOptional()
  declare isListed?: boolean;
}
