import { IsMongoId, IsInt, IsPositive } from 'class-validator';

export class SellOrderDto {
  @IsMongoId()
  declare stockId: string;

  @IsInt()
  @IsPositive()
  declare shares: number;
}
