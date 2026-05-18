import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MemberGuard } from '../common/guards/member.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { JwtPayload, CmsRole } from '../types';
import {
  DepositDto,
  ConfirmDepositDto,
  WithdrawDto,
  TransactionQueryDto,
  ManualAdjustDto,
  ReviewWithdrawalDto,
} from './dto/wallet.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('balance')
  @UseGuards(JwtAuthGuard, MemberGuard)
  getBalance(@CurrentUser() user: JwtPayload) {
    return this.walletService.getBalance(user.sub);
  }

  @Post('deposit')
  @UseGuards(JwtAuthGuard, MemberGuard)
  deposit(@CurrentUser() user: JwtPayload, @Body() dto: DepositDto) {
    return this.walletService.deposit(user.sub, dto);
  }

  @Post('deposit/confirm')
  confirmDeposit(@Body() dto: ConfirmDepositDto) {
    return this.walletService.confirmDeposit(dto);
  }

  @Post('withdraw')
  @UseGuards(JwtAuthGuard, MemberGuard)
  withdraw(@CurrentUser() user: JwtPayload, @Body() dto: WithdrawDto) {
    return this.walletService.requestWithdrawal(user.sub, dto);
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard, MemberGuard)
  getTransactions(@CurrentUser() user: JwtPayload, @Query() query: TransactionQueryDto) {
    return this.walletService.getTransactionHistory(user.sub, query);
  }

  // CMS endpoints
  @Get('withdrawals/pending')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.SUPPORT_AGENT)
  getPendingWithdrawals(@Query() query: PaginationQueryDto) {
    return this.walletService.getPendingWithdrawals(query);
  }

  @Patch('withdrawals/:id/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.SUPPORT_AGENT)
  reviewWithdrawal(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReviewWithdrawalDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.walletService.reviewWithdrawal(id, dto, user.sub);
  }

  @Post('members/:id/adjust')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR)
  manualAdjust(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ManualAdjustDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.walletService.manualAdjust(id, dto, user.sub);
  }
}
