import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MemberGuard } from '../common/guards/member.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../types';
import { BuyOrderDto, SellOrderDto } from './dto/order.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

@Controller('orders')
@UseGuards(JwtAuthGuard, MemberGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('buy')
  buy(@CurrentUser() user: JwtPayload, @Body() dto: BuyOrderDto) {
    return this.ordersService.buy(user.sub, dto);
  }

  @Post('sell')
  sell(@CurrentUser() user: JwtPayload, @Body() dto: SellOrderDto) {
    return this.ordersService.sell(user.sub, dto);
  }

  @Get('portfolio')
  getPortfolio(@CurrentUser() user: JwtPayload) {
    return this.ordersService.getPortfolio(user.sub);
  }

  @Get('history')
  getOrderHistory(@CurrentUser() user: JwtPayload, @Query() query: PaginationQueryDto) {
    return this.ordersService.getOrderHistory(user.sub, query);
  }
}
