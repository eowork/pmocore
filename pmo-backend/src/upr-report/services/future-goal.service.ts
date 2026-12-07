import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprFutureGoal, UPRReport } from '../../database/entities';
import { UprFutureGoalRepository } from '../repository/upr-future-goal.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  CreateFutureGoalDto,
  FutureGoalResponseDto,
  MoveFutureGoalDto,
  QueryFutureGoalDto,
  ReorderFutureGoalsDto,
  UpdateFutureGoalDto,
} from '../dto';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';

// Fields of UpdateFutureGoalDto that may be cleared by sending null. Null for any other
// field is rejected, since those columns are NOT NULL (outcomes is cleared with []).
const NULLABLE_FIELDS = new Set(['target_date_of_completion']);

/**
 * Future goals of a UPR report. Reading is open to Admin/Staff; every change goes through
 * findModifiableReport, so only the report's preparer can make it, and only while the report
 * is DRAFT or RETURNED.
 */
@Injectable()
export class FutureGoalService {
  constructor(
    @InjectRepository(UprFutureGoal)
    private readonly goalRepo: UprFutureGoalRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * All future goals of one report, in form order. Not paginated. A missing or soft-deleted
   * report is a 404, so [] always means "report found, nothing added yet".
   */
  async findByReport(
    query: QueryFutureGoalDto,
    user: JwtPayload,
  ): Promise<FutureGoalResponseDto[]> {
    // 404 if the report is missing or deleted, 403 if the user may not view it.
    await findViewableReport(this.uprRepo, query.report_id, user);

    const goals = await this.goalRepo.findByReport(query.report_id);
    return goals.map((g) => FutureGoalResponseDto.fromEntity(g));
  }

  /** One future goal by id. Soft-deleted ones are a 404. */
  async findOne(id: string, user: JwtPayload): Promise<FutureGoalResponseDto> {
    const goal = await this.findEntity(id);
    await findViewableReport(this.uprRepo, goal.report.id, user);
    return FutureGoalResponseDto.fromEntity(goal);
  }

  /** Add a future goal to a report, at the end of its list unless sort_order is given. */
  async create(
    dto: CreateFutureGoalDto,
    user: JwtPayload,
  ): Promise<FutureGoalResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );

    const goal = this.goalRepo.create({
      report,
      initiative: dto.initiative,
      target_date_of_completion: dto.target_date_of_completion ?? undefined,
      outcomes: dto.outcomes ?? [],
      sort_order:
        dto.sort_order ?? (await this.goalRepo.nextSortOrder(report.id)),
    });

    await this.goalRepo.getEntityManager().persist(goal).flush();
    return FutureGoalResponseDto.fromEntity(goal);
  }

  /** Update a future goal. Only the fields sent are changed. */
  async update(
    id: string,
    dto: UpdateFutureGoalDto,
    user: JwtPayload,
  ): Promise<FutureGoalResponseDto> {
    const goal = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, goal.report.id, user);

    const sent = Object.entries(dto).filter(([, value]) => value !== undefined);
    if (sent.length === 0) {
      throw new BadRequestException('No updatable fields were provided');
    }
    const nulled = sent
      .filter(([key, value]) => value === null && !NULLABLE_FIELDS.has(key))
      .map(([key]) => key);
    if (nulled.length > 0) {
      throw new BadRequestException(`${nulled.join(', ')} cannot be null`);
    }

    if (dto.initiative !== undefined) goal.initiative = dto.initiative;
    if (dto.target_date_of_completion !== undefined) {
      goal.target_date_of_completion =
        dto.target_date_of_completion ?? undefined;
    }
    if (dto.outcomes !== undefined) goal.outcomes = dto.outcomes;
    if (dto.sort_order !== undefined) goal.sort_order = dto.sort_order;

    await this.goalRepo.getEntityManager().flush();
    return FutureGoalResponseDto.fromEntity(goal);
  }

  /** Reorder all future goals of a report. ids must list each one exactly once. */
  async reorder(
    dto: ReorderFutureGoalsDto,
    user: JwtPayload,
  ): Promise<FutureGoalResponseDto[]> {
    return this.goalRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const goals = await em
        .getRepository(UprFutureGoal)
        .findByReport(dto.report_id);
      const ordered = reorderByIds(goals, dto.ids, 'future goals');

      // transactional() flushes and commits after this returns.
      return ordered.map((g) => FutureGoalResponseDto.fromEntity(g));
    });
  }

  /** Move one future goal to a 1-based position. Returns the list in its new order. */
  async move(
    id: string,
    dto: MoveFutureGoalDto,
    user: JwtPayload,
  ): Promise<FutureGoalResponseDto[]> {
    return this.goalRepo.getEntityManager().transactional(async (em) => {
      const goalRepo = em.getRepository(UprFutureGoal);
      const goal = await goalRepo.findOne({ id });
      if (!goal) {
        throw new NotFoundException(`UPR future goal ${id} not found`);
      }

      const reportId = goal.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const goals = moveToPosition(
        await goalRepo.findByReport(reportId),
        id,
        dto.position,
      );
      return goals.map((g) => FutureGoalResponseDto.fromEntity(g));
    });
  }

  /** Soft-delete a future goal: sets deleted_at instead of removing the row. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const goal = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, goal.report.id, user);

    goal.deletedAt = new Date();
    await this.goalRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprFutureGoal> {
    const goal = await this.goalRepo.findOne({ id });
    if (!goal) {
      throw new NotFoundException(`UPR future goal ${id} not found`);
    }
    return goal;
  }
}
