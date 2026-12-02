import { EntityRepository } from '@mikro-orm/postgresql';
import type { UPRReport } from '../../database/entities/upr-report.entity';

export class UprReportRepository extends EntityRepository<UPRReport> {}
