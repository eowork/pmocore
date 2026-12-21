import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprCatchUpPlan, UPRReport } from '../../database/entities';
import { UprCatchUpPlanRepository } from '../repository/upr-catch-up-plan.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  CatchUpPlanAmountsDto,
  CatchUpPlanGroupDto,
  CatchUpPlanListResponseDto,
  CatchUpPlanResponseDto,
  CreateCatchUpPlanDto,
  MoveCatchUpPlanDto,
  QueryCatchUpPlanDto,
  ReorderCatchUpPlansDto,
  UpdateCatchUpPlanDto,
} from '../dto';
import { UprAppropriationType } from '../enums';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';
import { sumAmounts } from '../utils/decimal';

// Columns copied straight from the DTO onto the entity; null clears them.
const OPTIONAL_FIELDS = [
  'appropriation_ps',
  'appropriation_mooe',
  'appropriation_co',
  'allotment_ps',
  'allotment_mooe',
  'allotment_co',
  'unreleased_ps',
  'unreleased_mooe',
  'unreleased_co',
  'reasons_underspending',
  'catch_up_plans',
  'facilitating_factors',
  'ways_forward',
] as const;

const NULLABLE_FIELDS = new Set<string>(OPTIONAL_FIELDS);

/**
 * Annex D.5 (Catch-up Plan for Financial, Reasons for Underspending, Facilitating
 * Factors, and Ways Forward) of a UPR report. Reading is open to whoever may view the
 * report; every change goes through findModifiableReport, so only the report's preparer
 * can make it, and only while the report is DRAFT or RETURNED.
 *
 * sort_order is counted per appropriation group (CURRENT / CONTINUING).
 */
@Injectable()
export class CatchUpPlanService {
  constructor(
    @InjectRepository(UprCatchUpPlan)
    private readonly planRepo: UprCatchUpPlanRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /** Both groups of a report, CURRENT then CONTINUING, rows in sort_order. */
  async findByReport(
    query: QueryCatchUpPlanDto,
    user: JwtPayload,
  ): Promise<CatchUpPlanListResponseDto> {
    await findViewableReport(this.uprRepo, query.report_id, user);
    const rows = await this.planRepo.findByReport(query.report_id);
    return {
      report_id: query.report_id,
      groups: Object.values(UprAppropriationType).map((type) =>
        toGroup(
          type,
          rows.filter((row) => row.appropriation_type === type),
        ),
      ),
    };
  }

  /** One row by id. Soft-deleted ones are a 404. */
  async findOne(id: string, user: JwtPayload): Promise<CatchUpPlanResponseDto> {
    const plan = await this.findEntity(id);
    await findViewableReport(this.uprRepo, plan.report.id, user);
    return toRow(plan);
  }

  /** Add a row to a group, at the end unless sort_order is given. */
  async create(
    dto: CreateCatchUpPlanDto,
    user: JwtPayload,
  ): Promise<CatchUpPlanResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );

    const plan = this.planRepo.create({
      report,
      appropriation_type: dto.appropriation_type,
      fiscal_year: dto.fiscal_year,
      sort_order:
        dto.sort_order ??
        (await this.planRepo.nextSortOrder(report.id, dto.appropriation_type)),
    });
    for (const field of OPTIONAL_FIELDS) {
      plan[field] = dto[field] ?? undefined;
    }

    await this.planRepo.getEntityManager().persist(plan).flush();
    return toRow(plan);
  }

  /**
   * Update a row. Only the fields sent are changed. Moving it to the other group puts it
   * at the end of that group unless sort_order is sent too.
   */
  async update(
    id: string,
    dto: UpdateCatchUpPlanDto,
    user: JwtPayload,
  ): Promise<CatchUpPlanResponseDto> {
    const plan = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, plan.report.id, user);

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

    const groupChanged =
      dto.appropriation_type !== undefined &&
      dto.appropriation_type !== plan.appropriation_type;

    if (dto.appropriation_type !== undefined) {
      plan.appropriation_type = dto.appropriation_type;
    }
    if (dto.fiscal_year !== undefined) plan.fiscal_year = dto.fiscal_year;
    for (const field of OPTIONAL_FIELDS) {
      if (dto[field] !== undefined) plan[field] = dto[field] ?? undefined;
    }

    if (dto.sort_order !== undefined) {
      plan.sort_order = dto.sort_order;
    } else if (groupChanged) {
      plan.sort_order = await this.planRepo.nextSortOrder(
        plan.report.id,
        plan.appropriation_type,
      );
    }

    await this.planRepo.getEntityManager().flush();
    return toRow(plan);
  }

  /** Reorder one group. ids must list each of its rows exactly once. */
  async reorder(
    dto: ReorderCatchUpPlansDto,
    user: JwtPayload,
  ): Promise<CatchUpPlanGroupDto> {
    return this.planRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const rows = (
        await em.getRepository(UprCatchUpPlan).findByReport(dto.report_id)
      ).filter((row) => row.appropriation_type === dto.appropriation_type);
      const ordered = reorderByIds(rows, dto.ids, 'rows in this group');

      // transactional() flushes and commits after this returns.
      return toGroup(dto.appropriation_type, ordered);
    });
  }

  /** Move a row to a 1-based position within its group. Returns the group. */
  async move(
    id: string,
    dto: MoveCatchUpPlanDto,
    user: JwtPayload,
  ): Promise<CatchUpPlanGroupDto> {
    return this.planRepo.getEntityManager().transactional(async (em) => {
      const repo = em.getRepository(UprCatchUpPlan);
      const plan = await repo.findOne({ id });
      if (!plan) {
        throw new NotFoundException(`UPR catch-up plan ${id} not found`);
      }

      const reportId = plan.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const rows = moveToPosition(
        (await repo.findByReport(reportId)).filter(
          (row) => row.appropriation_type === plan.appropriation_type,
        ),
        id,
        dto.position,
      );
      return toGroup(plan.appropriation_type, rows);
    });
  }

  /** Soft-delete a row: sets deleted_at instead of removing it. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const plan = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, plan.report.id, user);

    plan.deletedAt = new Date();
    await this.planRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprCatchUpPlan> {
    const plan = await this.planRepo.findOne({ id });
    if (!plan) {
      throw new NotFoundException(`UPR catch-up plan ${id} not found`);
    }
    return plan;
  }
}

/** PS, MOOE, CO normalized to two decimals, plus their TOTAL. */
function amounts(
  ps?: string | null,
  mooe?: string | null,
  co?: string | null,
): CatchUpPlanAmountsDto {
  // sumAmounts of a single value pads it to two decimals ("1500" -> "1500.00").
  return {
    ps: sumAmounts([ps]),
    mooe: sumAmounts([mooe]),
    co: sumAmounts([co]),
    total: sumAmounts([ps, mooe, co]),
  };
}

function toRow(plan: UprCatchUpPlan): CatchUpPlanResponseDto {
  return {
    id: plan.id,
    report_id: plan.report.id,
    appropriation_type: plan.appropriation_type,
    fiscal_year: plan.fiscal_year,
    appropriations: amounts(
      plan.appropriation_ps,
      plan.appropriation_mooe,
      plan.appropriation_co,
    ),
    allotment: amounts(
      plan.allotment_ps,
      plan.allotment_mooe,
      plan.allotment_co,
    ),
    unreleased: amounts(
      plan.unreleased_ps,
      plan.unreleased_mooe,
      plan.unreleased_co,
    ),
    reasons_underspending: plan.reasons_underspending ?? null,
    catch_up_plans: plan.catch_up_plans ?? null,
    facilitating_factors: plan.facilitating_factors ?? null,
    ways_forward: plan.ways_forward ?? null,
    sort_order: plan.sort_order,
    created_at: plan.created_at,
    updated_at: plan.updated_at,
  };
}

function toGroup(
  type: UprAppropriationType,
  rows: UprCatchUpPlan[],
): CatchUpPlanGroupDto {
  return { appropriation_type: type, rows: rows.map(toRow) };
}
