import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprBestPractices, UPRReport } from '../../database/entities';
import { UprBestPracticesRepository } from '../repository/upr-best-practices.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  BestPracticeResponseDto,
  CreateBestPracticeDto,
  MoveBestPracticeDto,
  QueryBestPracticeDto,
  ReorderBestPracticesDto,
  UpdateBestPracticeDto,
} from '../dto';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';

/**
 * Best practices of a UPR report. Reading is open to Admin/Staff; every change goes through
 * findModifiableReport, so only the report's preparer can make it, and only while the report
 * is DRAFT or RETURNED.
 */
@Injectable()
export class BestPracticesService {
  constructor(
    @InjectRepository(UprBestPractices)
    private readonly practiceRepo: UprBestPracticesRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * All best practices of one report, in form order. Not paginated. A missing or
   * soft-deleted report is a 404, so [] always means "report found, nothing added yet".
   */
  async findByReport(
    query: QueryBestPracticeDto,
    user: JwtPayload,
  ): Promise<BestPracticeResponseDto[]> {
    // 404 if the report is missing or deleted, 403 if the user may not view it.
    await findViewableReport(this.uprRepo, query.report_id, user);

    const practices = await this.practiceRepo.findByReport(query.report_id);
    return practices.map((p) => BestPracticeResponseDto.fromEntity(p));
  }

  /** One best practice by id. Soft-deleted ones are a 404. */
  async findOne(
    id: string,
    user: JwtPayload,
  ): Promise<BestPracticeResponseDto> {
    const practice = await this.findEntity(id);
    await findViewableReport(this.uprRepo, practice.report.id, user);
    return BestPracticeResponseDto.fromEntity(practice);
  }

  /** Add a best practice to a report, at the end of its list unless sort_order is given. */
  async create(
    dto: CreateBestPracticeDto,
    user: JwtPayload,
  ): Promise<BestPracticeResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );

    const practice = this.practiceRepo.create({
      report,
      description: dto.description,
      sort_order:
        dto.sort_order ?? (await this.practiceRepo.nextSortOrder(report.id)),
    });

    await this.practiceRepo.getEntityManager().persist(practice).flush();
    return BestPracticeResponseDto.fromEntity(practice);
  }

  /** Update a best practice. Only the fields sent are changed. */
  async update(
    id: string,
    dto: UpdateBestPracticeDto,
    user: JwtPayload,
  ): Promise<BestPracticeResponseDto> {
    const practice = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, practice.report.id, user);

    const sent = Object.entries(dto).filter(([, value]) => value !== undefined);
    if (sent.length === 0) {
      throw new BadRequestException('No updatable fields were provided');
    }
    const nulled = sent.filter(([, value]) => value === null);
    if (nulled.length > 0) {
      throw new BadRequestException(
        `${nulled.map(([key]) => key).join(', ')} cannot be null`,
      );
    }

    if (dto.description !== undefined) practice.description = dto.description;
    if (dto.sort_order !== undefined) practice.sort_order = dto.sort_order;

    await this.practiceRepo.getEntityManager().flush();
    return BestPracticeResponseDto.fromEntity(practice);
  }

  /** Reorder all best practices of a report. ids must list each one exactly once. */
  async reorder(
    dto: ReorderBestPracticesDto,
    user: JwtPayload,
  ): Promise<BestPracticeResponseDto[]> {
    return this.practiceRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const practices = await em
        .getRepository(UprBestPractices)
        .findByReport(dto.report_id);
      const ordered = reorderByIds(practices, dto.ids, 'best practices');

      // transactional() flushes and commits after this returns.
      return ordered.map((p) => BestPracticeResponseDto.fromEntity(p));
    });
  }

  /** Move one best practice to a 1-based position. Returns the list in its new order. */
  async move(
    id: string,
    dto: MoveBestPracticeDto,
    user: JwtPayload,
  ): Promise<BestPracticeResponseDto[]> {
    return this.practiceRepo.getEntityManager().transactional(async (em) => {
      const practiceRepo = em.getRepository(UprBestPractices);
      const practice = await practiceRepo.findOne({ id });
      if (!practice) {
        throw new NotFoundException(`UPR best practice ${id} not found`);
      }

      const reportId = practice.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const practices = moveToPosition(
        await practiceRepo.findByReport(reportId),
        id,
        dto.position,
      );
      return practices.map((p) => BestPracticeResponseDto.fromEntity(p));
    });
  }

  /** Soft-delete a best practice: sets deleted_at instead of removing the row. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const practice = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, practice.report.id, user);

    practice.deletedAt = new Date();
    await this.practiceRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprBestPractices> {
    const practice = await this.practiceRepo.findOne({ id });
    if (!practice) {
      throw new NotFoundException(`UPR best practice ${id} not found`);
    }
    return practice;
  }
}
