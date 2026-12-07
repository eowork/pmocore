import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsUUID,
  Min,
} from 'class-validator';

/**
 * DTOs shared by every UPR report section (initiatives, best practices, ...). Each section
 * extends these under its own name, so the list, reorder and move endpoints validate the
 * same way everywhere.
 */

/** Query string for GET /upr/<section>?report_id=. */
export class ReportSectionQueryDto {
  @ApiProperty({ format: 'uuid', description: 'The UPR report to list' })
  @IsUUID()
  report_id!: string;
}

/**
 * Body for PUT /upr/<section>/reorder.
 *
 * ids is the report's complete list of live rows in the new order: every one exactly once,
 * nothing from another report. Position in the array becomes sort_order (1-based).
 */
export class ReorderReportSectionDto {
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

/** Body for PATCH /upr/<section>/:id/move. */
export class MoveReportSectionDto {
  @ApiProperty({
    minimum: 1,
    example: 3,
    description:
      "1-based position in the report's list. A value past the end moves it to the end.",
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  position!: number;
}
