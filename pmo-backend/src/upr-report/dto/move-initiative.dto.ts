import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** Body for PATCH /upr/initiatives/:id/move. */
export class MoveInitiativeDto {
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
