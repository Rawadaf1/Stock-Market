import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MemberGuard } from '../common/guards/member.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../types';
import { CreatePriceAlertDto } from './dto/create-price-alert.dto';
import { AlertsQueryDto } from './dto/alerts-query.dto';
import { NotificationsService } from './notifications.service';

@Controller('alerts')
@UseGuards(JwtAuthGuard, MemberGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post()
  async createAlert(@CurrentUser() user: JwtPayload, @Body() dto: CreatePriceAlertDto) {
    return this.notificationsService.createAlert(user.sub, dto);
  }

  @Get()
  async getMyAlerts(@CurrentUser() user: JwtPayload, @Query() query: AlertsQueryDto) {
    return this.notificationsService.getMyAlerts(user.sub, query);
  }
}
