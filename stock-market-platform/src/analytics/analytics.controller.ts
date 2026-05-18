import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CmsRole } from '../types';
import {
  ActiveMembersQueryDto,
  TopStocksQueryDto,
  TradingVolumeQueryDto,
} from './dto/analytics-query.dto';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(CmsRole.ADMINISTRATOR, CmsRole.ANALYST)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('volume')
  getTradingVolume(@Query() query: TradingVolumeQueryDto) {
    return this.analyticsService.getTradingVolume(query);
  }

  @Get('stocks/top')
  getTopTradedStocks(@Query() query: TopStocksQueryDto) {
    return this.analyticsService.getTopTradedStocks(query);
  }

  @Get('aum')
  getAum() {
    return this.analyticsService.getAum();
  }

  @Get('members/active')
  getMostActiveMembers(@Query() query: ActiveMembersQueryDto) {
    return this.analyticsService.getMostActiveMembers(query);
  }

  @Get('sectors')
  getSectorAllocation() {
    return this.analyticsService.getSectorAllocation();
  }

  @Get('admin/summary')
  @Roles(CmsRole.ADMINISTRATOR)
  getAdminSummary() {
    return this.analyticsService.getAdminSummary();
  }

  @Get('admin/negative-balances')
  @Roles(CmsRole.ADMINISTRATOR)
  getNegativeBalanceAlert() {
    return this.analyticsService.getLatestNegativeBalanceAlert();
  }
}
