import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateInitiativeDto } from './create-initiative.dto';

/**
 * Body for PUT /upr/initiatives/:id.
 *
 * Every field of create except report_id (an initiative cannot move to another report), all
 * optional. Only the fields sent are changed. drive_link and attachment_id accept null to
 * clear them; null for any other field is a 400.
 */
export class UpdateInitiativeDto extends PartialType(
  OmitType(CreateInitiativeDto, ['report_id'] as const),
) {}
