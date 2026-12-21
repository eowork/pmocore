import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { UprFundUtilization, UPRReport } from '../../database/entities';
import { UprFundUtilizationRepository } from '../repository/upr-fund-utilization.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  CreateFundUtilizationDto,
  FundUtilizationFiguresDto,
  FundUtilizationListResponseDto,
  FundUtilizationResponseDto,
  FundUtilizationSectionDto,
  MoveFundUtilizationDto,
  QueryFundUtilizationDto,
  ReorderFundUtilizationsDto,
  UpdateFundUtilizationDto,
} from '../dto';
import { UprFundUtilizationSection } from '../enums';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';
import { percentOf, sumAmounts } from '../utils/decimal';

const AMOUNT_FIELDS = [
  'allotment',
  'target',
  'obligation',
  'disbursement',
] as const;

/**
 * Annex D.2 (RAF programs and LFPs), D.3 (IGF), D.4 (BRF) and D.6 (externally funded
 * projects) of a UPR report. Reading is open to whoever may view the report; every change
 * goes through findModifiableReport, so only the report's preparer can make it, and only
 * while the report is DRAFT or RETURNED.
 *
 * sort_order is counted per section. A row never changes section.
 */
@Injectable()
export class FundUtilizationService {
  constructor(
    @InjectRepository(UprFundUtilization)
    private readonly rowRepo: UprFundUtilizationRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /** Every section of a report (or just the requested one) with rows and TOTAL. */
  async findByReport(
    query: QueryFundUtilizationDto,
    user: JwtPayload,
  ): Promise<FundUtilizationListResponseDto> {
    await findViewableReport(this.uprRepo, query.report_id, user);

    const rows = await this.rowRepo.findByReport(
      query.report_id,
      query.section,
    );
    const sections = query.section
      ? [query.section]
      : Object.values(UprFundUtilizationSection);
    return {
      report_id: query.report_id,
      sections: sections.map((section) =>
        toSection(
          section,
          rows.filter((row) => row.section === section),
        ),
      ),
    };
  }

  /** One row by id. Soft-deleted ones are a 404. */
  async findOne(
    id: string,
    user: JwtPayload,
  ): Promise<FundUtilizationResponseDto> {
    const row = await this.findEntity(id);
    await findViewableReport(this.uprRepo, row.report.id, user);
    return toRow(row);
  }

  /** Add a row to a section, at the end unless sort_order is given. */
  async create(
    dto: CreateFundUtilizationDto,
    user: JwtPayload,
  ): Promise<FundUtilizationResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );
    assertName(dto.section, dto.name);

    if (dto.section === UprFundUtilizationSection.BRF) {
      const existing = await this.rowRepo.findByReport(
        report.id,
        UprFundUtilizationSection.BRF,
      );
      if (existing.length > 0) throw brfConflict(existing[0].id);
    }

    const row = this.rowRepo.create({
      report,
      section: dto.section,
      name: dto.name ?? undefined,
      sort_order:
        dto.sort_order ??
        (await this.rowRepo.nextSortOrder(report.id, dto.section)),
    });
    for (const field of AMOUNT_FIELDS) {
      row[field] = dto[field] ?? undefined;
    }

    try {
      await this.rowRepo.getEntityManager().persist(row).flush();
    } catch (error) {
      // Two BRF rows created at the same moment: the partial unique index catches it.
      if (error instanceof UniqueConstraintViolationException) {
        throw brfConflict();
      }
      throw error;
    }
    return toRow(row);
  }

  /** Update a row. Only the fields sent are changed. */
  async update(
    id: string,
    dto: UpdateFundUtilizationDto,
    user: JwtPayload,
  ): Promise<FundUtilizationResponseDto> {
    const row = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, row.report.id, user);

    const sent = Object.entries(dto).filter(([, value]) => value !== undefined);
    if (sent.length === 0) {
      throw new BadRequestException('No updatable fields were provided');
    }
    if ((dto.sort_order as unknown) === null) {
      throw new BadRequestException('sort_order cannot be null');
    }
    if (dto.name !== undefined) {
      assertName(row.section, dto.name);
      row.name = dto.name ?? undefined;
    }

    for (const field of AMOUNT_FIELDS) {
      if (dto[field] !== undefined) row[field] = dto[field] ?? undefined;
    }
    if (dto.sort_order !== undefined) row.sort_order = dto.sort_order;

    await this.rowRepo.getEntityManager().flush();
    return toRow(row);
  }

  /** Reorder one section. ids must list each of its rows exactly once. */
  async reorder(
    dto: ReorderFundUtilizationsDto,
    user: JwtPayload,
  ): Promise<FundUtilizationSectionDto> {
    return this.rowRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const rows = await em
        .getRepository(UprFundUtilization)
        .findByReport(dto.report_id, dto.section);
      const ordered = reorderByIds(rows, dto.ids, 'rows in this section');

      // transactional() flushes and commits after this returns.
      return toSection(dto.section, ordered);
    });
  }

  /** Move a row to a 1-based position within its section. Returns the section. */
  async move(
    id: string,
    dto: MoveFundUtilizationDto,
    user: JwtPayload,
  ): Promise<FundUtilizationSectionDto> {
    return this.rowRepo.getEntityManager().transactional(async (em) => {
      const repo = em.getRepository(UprFundUtilization);
      const row = await repo.findOne({ id });
      if (!row) {
        throw new NotFoundException(`UPR fund utilization row ${id} not found`);
      }

      const reportId = row.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const rows = moveToPosition(
        await repo.findByReport(reportId, row.section),
        id,
        dto.position,
      );
      return toSection(row.section, rows);
    });
  }

  /** Soft-delete a row: sets deleted_at instead of removing it. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const row = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, row.report.id, user);

    row.deletedAt = new Date();
    await this.rowRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprFundUtilization> {
    const row = await this.rowRepo.findOne({ id });
    if (!row) {
      throw new NotFoundException(`UPR fund utilization row ${id} not found`);
    }
    return row;
  }
}

/** BRF has no name column on the form; every other section is a named list. */
function assertName(
  section: UprFundUtilizationSection,
  name: string | null | undefined,
): void {
  if (section === UprFundUtilizationSection.BRF) {
    if (name) {
      throw new BadRequestException('name must be empty for the BRF row');
    }
    return;
  }
  if (!name) {
    throw new BadRequestException(`name is required for ${section} rows`);
  }
}

function brfConflict(existingId?: string): ConflictException {
  return new ConflictException(
    existingId
      ? `This report already has a BRF row (${existingId}); update it instead`
      : 'This report already has a BRF row; update it instead',
  );
}

/** Amounts normalized to two decimals, with the three percentages computed. */
function figures(
  allotment: string | null | undefined,
  target: string | null | undefined,
  obligation: string | null | undefined,
  disbursement: string | null | undefined,
): FundUtilizationFiguresDto {
  // sumAmounts of a single value pads it to two decimals ("1500" -> "1500.00").
  const a = sumAmounts([allotment]);
  const t = sumAmounts([target]);
  const o = sumAmounts([obligation]);
  const d = sumAmounts([disbursement]);
  return {
    allotment: a,
    target: t,
    obligation: o,
    utilization_per_target: percentOf(o, t),
    utilization_per_approved_budget: percentOf(o, a),
    disbursement: d,
    disbursement_rate: percentOf(d, o),
  };
}

function toRow(row: UprFundUtilization): FundUtilizationResponseDto {
  return {
    id: row.id,
    report_id: row.report.id,
    section: row.section,
    name: row.name ?? null,
    ...figures(row.allotment, row.target, row.obligation, row.disbursement),
    sort_order: row.sort_order,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function toSection(
  section: UprFundUtilizationSection,
  rows: UprFundUtilization[],
): FundUtilizationSectionDto {
  return {
    section,
    rows: rows.map(toRow),
    total: figures(
      sumAmounts(rows.map((r) => r.allotment)),
      sumAmounts(rows.map((r) => r.target)),
      sumAmounts(rows.map((r) => r.obligation)),
      sumAmounts(rows.map((r) => r.disbursement)),
    ),
  };
}
