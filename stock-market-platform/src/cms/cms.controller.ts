import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { CmsService } from './cms.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CmsRole } from '../types';
import { CreateCmsUserDto } from './dto/cms.dto';
import { CmsUsersQueryDto } from './dto/cms-query.dto';

@Controller('cms/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(CmsRole.ADMINISTRATOR)
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Post()
  createUser(@Body() dto: CreateCmsUserDto) {
    return this.cmsService.createUser(dto);
  }

  @Get()
  findAll(@Query() query: CmsUsersQueryDto) {
    return this.cmsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.cmsService.findOne(id);
  }

  @Patch(':id/deactivate')
  deactivate(@Param('id', ParseObjectIdPipe) id: string) {
    return this.cmsService.deactivate(id);
  }
}
