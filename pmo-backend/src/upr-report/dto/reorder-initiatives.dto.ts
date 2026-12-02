import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsUUID,
} from 'class-validator';

/**
 * Body for PUT /upr/initiatives/reorder.
 *
 * ids is the report's complete list of live initiatives in the new order: every one exactly
 * once, nothing from another report. Position in the array becomes sort_order (1-based).
 */
export class ReorderInitiativesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  report_id!: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[];
}
