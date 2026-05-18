import { IsMongoId, IsInt, IsPositive } from 'class-validator';

export class BuyOrderDto {
  @IsMongoId()
  declare stockId: string;

  @IsInt()
  @IsPositive()
  declare shares: number;
}
