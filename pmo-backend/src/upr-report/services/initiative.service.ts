import { Injectable, NotFoundException } from '@nestjs/common';
import { UprInitiativeRepository } from '../repository/upr-initiatives.repository';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprInitiative, UPRReport } from '../../database/entities';
import { UprReportRepository } from '../repository/upr-report.repository';
import { InitiativeResponseDto } from '../dto';

@Injectable()
export class InitiativeService {
  constructor(
    @InjectRepository(UprInitiative)
    private readonly initiativeRepo: UprInitiativeRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * One initiative by id, with its attachment metadata.
   *
   * Soft-deleted initiatives are hidden by the notDeleted filter, so they are a 404. Deleting
   * a report soft-deletes its initiatives too, so an initiative of a deleted report is also
   * a 404.
   */
  async findInitiative(id: string): Promise<InitiativeResponseDto> {
    const initiative = await this.initiativeRepo.findOne(
      { id },
      { populate: ['attachment'] },
    );
    if (!initiative) {
      throw new NotFoundException(`UPR initiative ${id} not found`);
    }

    return InitiativeResponseDto.fromEntity(initiative);
  }
}
