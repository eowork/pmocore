import { EntityRepository } from '@mikro-orm/core';
import { CorrectiveActionRequest } from '../../database/entities';

export class CorrectiveActionRequestRepository extends EntityRepository<CorrectiveActionRequest> {}
