import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { InitiativeService } from '../services/initiative.service';

@ApiTags('M&E Initiatives')
@ApiBearerAuth('JWT-auth')
@Controller('upr/initiatives')
export class InitiativeController {
  constructor(private readonly service: InitiativeService) {}

  @Get(':id')
  @ApiParam({
    name: 'initiative_id',
    description: 'UPR initiative id',
  })
  @ApiOperation({
    summary: 'Get specific UPR initiative',
    description: 'Retrieves a specific UPR initiative by its ID',
  })
  getUprInitiative(@Param('id') id: string) {
    return this.service.findInitiative(id);
  }
}
