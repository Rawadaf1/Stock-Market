import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { StocksService } from './stocks.service';
import {
  CreateStockDto,
  UpdateStockDto,
  StockQueryDto,
  PriceHistoryQueryDto,
} from './dto/stock.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CmsRole } from '../types';

@Controller('stocks')
export class StocksController {
  constructor(private readonly stocksService: StocksService) {}

  // Public: list all listed stocks
  @Get()
  findAll(@Query() query: StockQueryDto) {
    return this.stocksService.findAll(query);
  }

  // Public: get single stock
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.stocksService.findOne(id);
  }

  // Public: price history
  @Get(':id/history')
  getPriceHistory(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: PriceHistoryQueryDto,
  ) {
    return this.stocksService.getPriceHistory(id, query.days);
  }

  // CMS: Analyst or Admin only
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.ANALYST)
  create(@Body() dto: CreateStockDto) {
    return this.stocksService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.ANALYST)
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateStockDto) {
    return this.stocksService.update(id, dto);
  }

  @Patch(':id/delist')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.ANALYST)
  delist(@Param('id', ParseObjectIdPipe) id: string) {
    return this.stocksService.delist(id);
  }
}
