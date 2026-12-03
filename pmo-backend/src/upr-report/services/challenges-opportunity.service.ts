import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprChallengesOpportunities, UPRReport } from '../../database/entities';
import { UprChallengesOpportunitiesRepository } from '../repository/upr-challenges-opportunities.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  ChallengeOpportunityResponseDto,
  CreateChallengeOpportunityDto,
  MoveChallengeOpportunityDto,
  QueryChallengeOpportunityDto,
  ReorderChallengesOpportunitiesDto,
  UpdateChallengeOpportunityDto,
} from '../dto';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';
import { ChallengeOpportunityType } from '../enums';

/**
 * Challenges and opportunities of a UPR report. They are two lists on the form, so ordering
 * (create, reorder, move) is per (report, item_type). Reading is open to Admin/Staff; every
 * change goes through findModifiableReport (preparer only, DRAFT or RETURNED only).
 */
@Injectable()
export class ChallengesOpportunityService {
  constructor(
    @InjectRepository(UprChallengesOpportunities)
    private readonly itemRepo: UprChallengesOpportunitiesRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * A report's challenges and opportunities, challenges first, each list in form order.
   * Filter with item_type for one list. A missing or soft-deleted report is a 404.
   */
  async findByReport(
    query: QueryChallengeOpportunityDto,
    user: JwtPayload,
  ): Promise<ChallengeOpportunityResponseDto[]> {
    // 404 if the report is missing or deleted, 403 if the user may not view it.
    await findViewableReport(this.uprRepo, query.report_id, user);

    const items = await this.itemRepo.findByReport(
      query.report_id,
      query.item_type,
    );
    return items.map((i) => ChallengeOpportunityResponseDto.fromEntity(i));
  }

  /** One challenge or opportunity by id. Soft-deleted ones are a 404. */
  async findOne(
    id: string,
    user: JwtPayload,
  ): Promise<ChallengeOpportunityResponseDto> {
    const item = await this.findEntity(id);
    await findViewableReport(this.uprRepo, item.report.id, user);
    return ChallengeOpportunityResponseDto.fromEntity(item);
  }

  /** Add one to a report, at the end of its list unless sort_order is given. */
  async create(
    dto: CreateChallengeOpportunityDto,
    user: JwtPayload,
  ): Promise<ChallengeOpportunityResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );

    const item = this.itemRepo.create({
      report,
      item_type: dto.item_type,
      description: dto.description,
      sort_order:
        dto.sort_order ??
        (await this.itemRepo.nextSortOrder(report.id, dto.item_type)),
    });

    await this.itemRepo.getEntityManager().persist(item).flush();
    return ChallengeOpportunityResponseDto.fromEntity(item);
  }

  /**
   * Update one. Only the fields sent are changed. A new item_type moves it to the end of the
   * other list unless sort_order is sent too.
   */
  async update(
    id: string,
    dto: UpdateChallengeOpportunityDto,
    user: JwtPayload,
  ): Promise<ChallengeOpportunityResponseDto> {
    const item = await this.findEntity(id);
    const reportId = item.report.id;
    await findModifiableReport(this.uprRepo, reportId, user);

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

    if (dto.description !== undefined) item.description = dto.description;

    if (dto.item_type !== undefined && dto.item_type !== item.item_type) {
      item.item_type = dto.item_type;
      item.sort_order =
        dto.sort_order ??
        (await this.itemRepo.nextSortOrder(reportId, dto.item_type));
    } else if (dto.sort_order !== undefined) {
      item.sort_order = dto.sort_order;
    }

    await this.itemRepo.getEntityManager().flush();
    return ChallengeOpportunityResponseDto.fromEntity(item);
  }

  /** Reorder one list (dto.item_type) of a report. ids must list each row exactly once. */
  async reorder(
    dto: ReorderChallengesOpportunitiesDto,
    user: JwtPayload,
  ): Promise<ChallengeOpportunityResponseDto[]> {
    return this.itemRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const items = await em
        .getRepository(UprChallengesOpportunities)
        .findByReport(dto.report_id, dto.item_type);
      const label =
        dto.item_type === ChallengeOpportunityType.CHALLENGE
          ? 'challenges'
          : 'opportunities';
      const ordered = reorderByIds(items, dto.ids, label);

      // transactional() flushes and commits after this returns.
      return ordered.map((i) => ChallengeOpportunityResponseDto.fromEntity(i));
    });
  }

  /**
   * Move one to a 1-based position within its own list. Returns that list in its new order.
   */
  async move(
    id: string,
    dto: MoveChallengeOpportunityDto,
    user: JwtPayload,
  ): Promise<ChallengeOpportunityResponseDto[]> {
    return this.itemRepo.getEntityManager().transactional(async (em) => {
      const itemRepo = em.getRepository(UprChallengesOpportunities);
      const item = await itemRepo.findOne({ id });
      if (!item) {
        throw new NotFoundException(
          `UPR challenge/opportunity ${id} not found`,
        );
      }

      const reportId = item.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const items = moveToPosition(
        await itemRepo.findByReport(reportId, item.item_type),
        id,
        dto.position,
      );
      return items.map((i) => ChallengeOpportunityResponseDto.fromEntity(i));
    });
  }

  /** Soft-delete one: sets deleted_at instead of removing the row. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const item = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, item.report.id, user);

    item.deletedAt = new Date();
    await this.itemRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprChallengesOpportunities> {
    const item = await this.itemRepo.findOne({ id });
    if (!item) {
      throw new NotFoundException(`UPR challenge/opportunity ${id} not found`);
    }
    return item;
  }
}
