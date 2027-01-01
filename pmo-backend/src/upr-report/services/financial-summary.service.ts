import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprFinancialSummary, UPRReport } from '../../database/entities';
import { UprFinancialSummaryRepository } from '../repository/upr-financial-summary.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  FinancialSummaryResponseDto,
  FinancialSummaryRowDto,
  QueryFinancialSummaryDto,
  UpsertFinancialSummaryDto,
} from '../dto';
import { UprExpenseClass, UprFund } from '../enums';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { percentOf, sumAmounts } from '../utils/decimal';

const AMOUNT_FIELDS = ['allocation', 'obligation', 'disbursement'] as const;

const cellKey = (fund: UprFund, expenseClass: UprExpenseClass) =>
  `${fund}:${expenseClass}`;

/**
 * Annex D.1 (Summary of Obligations and Disbursements) of a UPR report. The table is a
 * fixed grid of fund x expense class, read and saved as a whole: GET returns all nine
 * cells with the computed rates and grand totals, PUT upserts the cells it is given.
 *
 * Reading is open to whoever may view the report; saving goes through
 * findModifiableReport, so only the report's preparer can do it, and only while the
 * report is DRAFT or RETURNED.
 */
@Injectable()
export class FinancialSummaryService {
  constructor(
    @InjectRepository(UprFinancialSummary)
    private readonly summaryRepo: UprFinancialSummaryRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /** The full D.1 grid of a report. Cells never saved come back with null amounts. */
  async findByReport(
    query: QueryFinancialSummaryDto,
    user: JwtPayload,
  ): Promise<FinancialSummaryResponseDto> {
    await findViewableReport(this.uprRepo, query.report_id, user);
    const rows = await this.summaryRepo.findByReport(query.report_id);
    return toResponse(query.report_id, rows);
  }

  /**
   * Save the given cells: a cell that exists is updated, one that does not is created.
   * Only the amounts sent change; null clears one. Returns the full grid.
   */
  async upsert(
    dto: UpsertFinancialSummaryDto,
    user: JwtPayload,
  ): Promise<FinancialSummaryResponseDto> {
    const seen = new Set<string>();
    for (const cell of dto.cells) {
      const key = cellKey(cell.fund, cell.expense_class);
      if (seen.has(key)) {
        throw new BadRequestException(
          `cells lists ${cell.fund} ${cell.expense_class} more than once`,
        );
      }
      seen.add(key);
    }

    return this.summaryRepo.getEntityManager().transactional(async (em) => {
      const report = await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );
      const repo = em.getRepository(UprFinancialSummary);
      const existing = new Map(
        (await repo.findByReport(report.id)).map((row) => [
          cellKey(row.fund, row.expense_class),
          row,
        ]),
      );

      for (const cell of dto.cells) {
        let row = existing.get(cellKey(cell.fund, cell.expense_class));
        if (!row) {
          row = repo.create({
            report,
            fund: cell.fund,
            expense_class: cell.expense_class,
          });
          em.persist(row);
        }
        for (const field of AMOUNT_FIELDS) {
          if (cell[field] !== undefined) row[field] = cell[field] ?? undefined;
        }
      }

      await em.flush();
      return toResponse(report.id, await repo.findByReport(report.id));
    });
  }
}

/** Builds the response grid: every fund and class in form order, plus rates and totals. */
function toResponse(
  reportId: string,
  rows: UprFinancialSummary[],
): FinancialSummaryResponseDto {
  const byKey = new Map(
    rows.map((row) => [cellKey(row.fund, row.expense_class), row]),
  );

  return {
    report_id: reportId,
    funds: Object.values(UprFund).map((fund) => {
      const classRows = Object.values(UprExpenseClass).map((expenseClass) => {
        const row = byKey.get(cellKey(fund, expenseClass));
        return {
          expense_class: expenseClass,
          ...withRates(
            row?.allocation ?? null,
            row?.obligation ?? null,
            row?.disbursement ?? null,
          ),
        };
      });
      return {
        fund,
        rows: classRows,
        grand_total: withRates(
          sumAmounts(classRows.map((r) => r.allocation)),
          sumAmounts(classRows.map((r) => r.obligation)),
          sumAmounts(classRows.map((r) => r.disbursement)),
        ),
      };
    }),
  };
}

/** Amounts normalized to two decimals, with BUR and disbursement rate computed. */
function withRates(
  allocation: string | null,
  obligation: string | null,
  disbursement: string | null,
): FinancialSummaryRowDto {
  // sumAmounts of a single value pads it to two decimals ("1500" -> "1500.00").
  const a = sumAmounts([allocation]);
  const o = sumAmounts([obligation]);
  const d = sumAmounts([disbursement]);
  return {
    allocation: a,
    obligation: o,
    budget_utilization_rate: percentOf(o, a),
    disbursement: d,
    disbursement_rate: percentOf(d, o),
  };
}
