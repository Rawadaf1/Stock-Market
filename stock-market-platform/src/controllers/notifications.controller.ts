import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { MemberGuard } from '../guards/member.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { JwtPayload } from '../types/index';
import { CreatePriceAlertDto } from '../dto/notifications/create-price-alert.dto';
import { AlertsQueryDto } from '../dto/notifications/alerts-query.dto';
import { NotificationsService } from '../services/notifications.service';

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
