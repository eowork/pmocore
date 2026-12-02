import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { InitiativeService } from '../services/initiative.service';
import { Roles, RolesGuard } from '../../auth';
import { InitiativeResponseDto } from '../dto';

@ApiTags('M&E Initiatives')
@ApiBearerAuth('JWT-auth')
@Controller('upr/initiatives')
// JwtAuthGuard is global (app.module); RolesGuard enforces @Roles on each route.
@UseGuards(RolesGuard)
export class InitiativeController {
  constructor(private readonly service: InitiativeService) {}

  @Get(':id')
  @Roles('Admin', 'Staff')
  @ApiParam({
    name: 'id',
    description: 'UPR initiative id',
  })
  @ApiOperation({
    summary: 'Get specific UPR initiative',
    description: 'Retrieves a specific UPR initiative by its ID',
  })
  @ApiOkResponse({ type: InitiativeResponseDto })
  @ApiNotFoundResponse({ description: 'Initiative not found' })
  getUprInitiative(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findInitiative(id);
  }
}
