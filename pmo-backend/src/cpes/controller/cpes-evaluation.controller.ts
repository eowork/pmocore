import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  JwtAuthGuard,
  ModuleAccessGuard,
  RequireModule,
  Roles,
  RolesGuard,
} from '../../auth';
import type { PaginatedResponse } from '../../common/dto';
import type { JwtPayload } from '../../common/interfaces';
import {
  CpesEvaluationListResponseDto,
  CpesEvaluationResponseDto,
  CreateCpesEvaluationDto,
  QueryCpesEvaluationDto,
} from '../dto';
import { CpesEvaluationService } from '../services/cpes-evaluation.service';

// CPES evaluations belong to construction projects, so they require the 'coi' module.
@ApiTags('Cpes Evaluations')
@ApiBearerAuth('JWT-auth')
@Controller('cpes/evaluations')
@UseGuards(JwtAuthGuard, RolesGuard, ModuleAccessGuard)
@RequireModule('coi')
@ApiForbiddenResponse({ description: 'No access to the COI module' })
export class CpesEvaluationController {
  constructor(private readonly service: CpesEvaluationService) {}

  @Get('construction-projects/:constructionProjectId')
  @Roles() // read open to any authenticated user who passes the module guard
  @ApiOperation({
    summary: 'List the CPES evaluations of a construction project (paginated)',
  })
  @ApiParam({
    name: 'constructionProjectId',
    description: 'Construction project id',
  })
  @ApiOkResponse({ type: CpesEvaluationListResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid project id or query parameters',
  })
  @ApiNotFoundResponse({ description: 'Construction project not found' })
  findAllByProject(
    @Param('constructionProjectId', ParseUUIDPipe)
    constructionProjectId: string,
    @Query() query: QueryCpesEvaluationDto,
  ): Promise<PaginatedResponse<CpesEvaluationResponseDto>> {
    return this.service.findAllByProject(constructionProjectId, query);
  }

  @Get(':id')
  @Roles() // read open to any authenticated user who passes the module guard
  @ApiOperation({ summary: 'Get one CPES evaluation' })
  @ApiParam({ name: 'id', description: 'CPES evaluation id' })
  @ApiOkResponse({ type: CpesEvaluationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid evaluation id' })
  @ApiNotFoundResponse({ description: 'CPES evaluation not found' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CpesEvaluationResponseDto> {
    return this.service.findOne(id);
  }

  @Post(':id')
  @Roles()
  @ApiOperation({
    summary: 'Create a CPES evaluation (DRAFT) for a construction project',
  })
  @ApiParam({ name: 'id', description: 'Construction Project Id' })
  @ApiCreatedResponse({ type: CpesEvaluationResponseDto })
  @ApiBadRequestResponse({
    description:
      'Invalid construction project id, validation failed, or the team lead is not an active user',
  })
  @ApiNotFoundResponse({ description: 'Construction project not found' })
  create(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateCpesEvaluationDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<CpesEvaluationResponseDto> {
    return this.service.create(id, body, user.sub);
  }
}
