import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { OrdersService } from '../services/orders.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { MemberGuard } from '../guards/member.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { JwtPayload } from '../types/index';
import { BuyOrderDto, SellOrderDto } from '../dto/orders/order.dto';
import { PaginationQueryDto } from '../dto/common/pagination-query.dto';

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
