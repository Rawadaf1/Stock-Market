import { Controller, Get, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { MembersService } from '../services/members.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { MemberGuard } from '../guards/member.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../pipes/parse-object-id.pipe';
import { JwtPayload, CmsRole } from '../types/index';
import { MembersQueryDto, ReinstateMemberDto, SuspendMemberDto } from '../dto/members/members.dto';
import { PaginationQueryDto } from '../dto/common/pagination-query.dto';

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  // Member: get own profile
  @Get('me')
  @UseGuards(JwtAuthGuard, MemberGuard)
  getProfile(@CurrentUser() user: JwtPayload) {
    return this.membersService.getProfile(user.sub);
  }

  // CMS: list all members
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.ANALYST, CmsRole.SUPPORT_AGENT)
  findAll(@Query() query: MembersQueryDto) {
    return this.membersService.findAll(query);
  }

  @Get(':id/audit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.SUPPORT_AGENT)
  getAuditTrail(@Param('id', ParseObjectIdPipe) id: string, @Query() query: PaginationQueryDto) {
    return this.membersService.getAuditTrail(id, query);
  }

  // CMS: get single member
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR, CmsRole.ANALYST, CmsRole.SUPPORT_AGENT)
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.membersService.findOne(id);
  }

  // CMS: suspend member
  @Patch(':id/suspend')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR)
  suspend(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SuspendMemberDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.membersService.suspend(id, dto, user.sub);
  }

  // CMS: reinstate member
  @Patch(':id/reinstate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(CmsRole.ADMINISTRATOR)
  reinstate(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReinstateMemberDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.membersService.reinstate(id, dto, user.sub);
  }
}
