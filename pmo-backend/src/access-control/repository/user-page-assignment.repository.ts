import { EntityRepository } from '@mikro-orm/core';
import { UserPageAssignment } from '../../database/entities';

export class UserPageAssignmentRepository extends EntityRepository<UserPageAssignment> {}
