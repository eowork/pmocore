import { EntityRepository } from '@mikro-orm/postgresql';
import type { UprInitiative } from '../../database/entities/upr-initiatives.entity';

export class UprInitiativeRepository extends EntityRepository<UprInitiative> {}
