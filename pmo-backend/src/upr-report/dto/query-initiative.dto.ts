import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Query string for GET /upr/initiatives. */
export class QueryInitiativeDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to list' })
  @IsUUID()
  report_id!: string;
}
