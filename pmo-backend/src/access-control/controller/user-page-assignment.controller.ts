import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../../auth';
import type { PaginatedResponse } from '../../common/dto';
import type { JwtPayload } from '../../common/interfaces';
import {
  CreateUserPageAssignmentDto,
  QueryUserPageAssignmentDto,
  UpdateUserPageAssignmentDto,
  UserPageAssignmentListResponseDto,
  UserPageAssignmentResponseDto,
} from '../dto';
import { UserPageAssignmentService } from '../services/user-page-assignment.service';

// Admin and SuperAdmin only, like user module assignments. RolesGuard lets is_superadmin
// users through.
@ApiTags('User Page Assignment')
@ApiBearerAuth('JWT-auth')
@Controller('user/page-assignment')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin', 'SuperAdmin')
@ApiForbiddenResponse({ description: 'Not an Admin or SuperAdmin' })
export class UserPageAssignmentController {
  constructor(private readonly service: UserPageAssignmentService) {}

  @Get()
  @ApiOperation({
    summary: 'List page grants, each with its user, page and module',
  })
  @ApiOkResponse({ type: UserPageAssignmentListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  findAll(
    @Query() query: QueryUserPageAssignmentDto,
  ): Promise<PaginatedResponse<UserPageAssignmentResponseDto>> {
    return this.service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one page grant' })
  @ApiParam({ name: 'id', description: 'Page grant id' })
  @ApiOkResponse({ type: UserPageAssignmentResponseDto })
  @ApiNotFoundResponse({ description: 'Page grant not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserPageAssignmentResponseDto> {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary:
      "Grant a page to a user, under their assignment to the page's module",
  })
  @ApiCreatedResponse({ type: UserPageAssignmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, the assignment or page is missing, the page is inactive, or the page is not in the module of the assignment',
  })
  @ApiConflictResponse({ description: 'The page is already granted' })
  create(
    @Body() dto: CreateUserPageAssignmentDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<UserPageAssignmentResponseDto> {
    return this.service.create(dto, user.sub);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Swap the granted page for another page of the same module',
  })
  @ApiParam({ name: 'id', description: 'Page grant id' })
  @ApiOkResponse({ type: UserPageAssignmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed, or the page is missing, inactive or in another module',
  })
  @ApiNotFoundResponse({ description: 'Page grant not found' })
  @ApiConflictResponse({ description: 'The new page is already granted' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserPageAssignmentDto,
  ): Promise<UserPageAssignmentResponseDto> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Revoke a page from a user (their module assignment is kept)',
  })
  @ApiParam({ name: 'id', description: 'Page grant id' })
  @ApiNoContentResponse({ description: 'Page grant deleted' })
  @ApiNotFoundResponse({ description: 'Page grant not found' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
