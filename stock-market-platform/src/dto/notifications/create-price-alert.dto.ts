import { IsMongoId, IsNumber, IsPositive } from 'class-validator';

export class CreatePriceAlertDto {
  @IsMongoId()
  declare stockId: string;

  @IsNumber()
  @IsPositive()
  declare targetPrice: number;
}
