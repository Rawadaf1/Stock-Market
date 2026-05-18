import { IsNumber, IsString } from 'class-validator';

export class ManualAdjustDto {
  @IsNumber()
  declare amount: number;

  @IsString()
  declare justification: string;
}
