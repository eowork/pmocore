import { EntityRepository } from '@mikro-orm/postgresql';
import type { UprAttachment } from '../../database/entities/upr-attachment.entity';

export class UprAttachmentRepository extends EntityRepository<UprAttachment> {}
