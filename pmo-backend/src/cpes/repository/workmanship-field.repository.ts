import { EntityRepository } from '@mikro-orm/core';
import { WorkmanshipField } from '../../database/entities';

export class WorkmanshipFieldRepository extends EntityRepository<WorkmanshipField> {}
