import { EntityRepository } from '@mikro-orm/core';
import { SystemModule } from '../../database/entities';

export class SystemModuleRepository extends EntityRepository<SystemModule> {}
