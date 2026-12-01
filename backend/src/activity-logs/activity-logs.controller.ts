import {
  Controller,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ActivityLogsService } from './activity-logs.service';
import { ActivityLogQueryDto } from './dto/activity-log-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/roles.guard';
import { Roles } from '../roles/roles.decorator';
import { Role } from '../roles/role.enum';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@ApiTags('Activity Logs')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('activity-logs')
export class ActivityLogsController {
  constructor(private readonly activityLogsService: ActivityLogsService) {}

  @Get('summary')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get platform summary statistics (ADMIN only)' })
  @ApiResponse({ status: 200, description: 'Summary counts for Admin Dashboard' })
  @ApiResponse({ status: 403, description: 'Forbidden: Admin role required' })
  async getSummary() {
    return this.activityLogsService.getAdminSummary();
  }

  @Get('me')
  @Roles(Role.STUDENT, Role.TEACHER)
  @ApiOperation({ summary: 'Get authenticated user own activity logs (STUDENT & TEACHER)' })
  @ApiResponse({ status: 200, description: 'Paginated list of user activity logs' })
  async getMyLogs(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationQueryDto,
  ) {
    return this.activityLogsService.findForUser(
      user.id,
      query.page || 1,
      query.limit || 20,
    );
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List all activity logs with filters and pagination (ADMIN only)' })
  @ApiResponse({ status: 200, description: 'Paginated activity logs' })
  @ApiResponse({ status: 403, description: 'Forbidden: Admin role required' })
  async findAll(@Query() query: ActivityLogQueryDto) {
    return this.activityLogsService.findAllForAdmin(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get single activity log details (ADMIN only)' })
  @ApiResponse({ status: 200, description: 'Activity log details' })
  @ApiResponse({ status: 403, description: 'Forbidden: Admin role required' })
  @ApiResponse({ status: 404, description: 'Activity log not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.activityLogsService.findOneForAdmin(id);
  }
}
