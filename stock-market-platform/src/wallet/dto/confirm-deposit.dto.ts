import { IsIn, IsString } from 'class-validator';

export class ConfirmDepositDto {
  @IsString()
  declare paymentReference: string;

  @IsIn(['succeeded', 'failed'])
  declare status: 'succeeded' | 'failed';

  @IsString()
  declare signature: string;
}
