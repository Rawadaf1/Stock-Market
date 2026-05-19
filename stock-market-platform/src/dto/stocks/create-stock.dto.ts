import { IsString, IsNotEmpty, IsNumber, IsPositive, IsOptional, MaxLength } from 'class-validator';

export class CreateStockDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5)
  declare ticker: string;

  @IsString()
  @IsNotEmpty()
  declare companyName: string;

  @IsString()
  @IsNotEmpty()
  declare sector: string;

  @IsNumber()
  @IsPositive()
  declare currentPrice: number;

  @IsString()
  @IsOptional()
  declare description?: string;
}
