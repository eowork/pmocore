import { EntityRepository } from '@mikro-orm/postgresql';
import { UPRReport } from '../../database/entities';

export class UprReportRepository extends EntityRepository<UPRReport> {}
