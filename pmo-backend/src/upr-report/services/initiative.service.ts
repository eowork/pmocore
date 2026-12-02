import { Injectable } from '@nestjs/common';
import { UprInitiativeRepository } from '../repository/upr-initiatives.repository';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprInitiative, UPRReport } from '../../database/entities';
import { UprReportRepository } from '../repository/upr-report.repository';

@Injectable()
export class InitiativeService {
  constructor(
    @InjectRepository(UprInitiative)
    private readonly initiativeRepo: UprInitiativeRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepoL: UprReportRepository,
  ) {}

  async findInitiative(id: string) {}
}
