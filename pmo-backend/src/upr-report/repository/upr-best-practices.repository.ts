import { EntityRepository } from '@mikro-orm/postgresql';
import type { UprBestPractices } from '../../database/entities/upr-best-practices.entity';

export class UprBestPracticesRepository extends EntityRepository<UprBestPractices> {}
