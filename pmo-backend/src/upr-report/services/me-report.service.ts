import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import {
  EntityManager,
  UniqueConstraintViolationException,
} from '@mikro-orm/postgresql';
import { QueryOrder } from '@mikro-orm/core';
import {
  UprAttachment,
  UprBestPractices,
  UprCatchUpPlan,
  UprChallengesOpportunities,
  UprFinancialSummary,
  UprFundUtilization,
  UprFutureGoal,
  UprInitiative,
  UprPhysicalProject,
  UprRdieProject,
  UPRReport,
  UprReportStatusHistory,
  User,
} from '../../database/entities';
import { renderPdfReport } from '../utils/pdf-renderer';
import { renderAnnexPdfReport } from '../utils/annex-pdf-renderer';
import { UprStatus } from '../enums';
import { createPaginatedResponse, PaginatedResponse } from '../../common/dto';
import {
  CreateUprReportDto,
  QueryUprReportDto,
  UpdateUprReportDto,
  UprReportFullResponseDto,
  UprReportResponseDto,
  UprReportStatusHistoryResponseDto,
} from '../dto';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  assertCanTransition,
  UprStatusAction,
} from '../utils/upr-status-workflow';
import { JwtPayload } from '../../common/interfaces';
import {
  APPROVER_VISIBLE_UPR_STATUSES,
  assertCanViewReport,
  findModifiableReport,
  findViewableReport,
  othersVisibleStatuses,
} from '../utils/upr-report-access';
import { UPR_REPORT_USERS } from '../utils/upr-report-users';

// The report fields a PUT may change. Anything else on the entity (status, created_by,
// timestamps) is never copied from the request.
const UPDATABLE_FIELDS = [
  'office_name',
  'fiscal_year',
  'quarter',
  'unit_office_profile',
  'quality_objective',
  'prepared_by',
] as const satisfies readonly (keyof UpdateUprReportDto & keyof UPRReport)[];

/** One AcroForm field as the inspection endpoint reports it. */
export interface PdfFieldInfo {
  /** The field name exactly as the template stores it. */
  name: string;
  /** The name trimmed of stray whitespace, which is the key the filler matches on. */
  key: string;
  type: string;
  /** Present only for the field types that offer a fixed set of values. */
  options?: string[];
}

export interface PdfFieldReport {
  template: string;
  hasXFA: boolean;
  count: number;
  fields: PdfFieldInfo[];
}

@Injectable()
export class MeReportService {
  private readonly logger = new Logger(MeReportService.name);

  constructor(
    private readonly em: EntityManager,
    private readonly uprReportRepository: UprReportRepository,
  ) {}

  /**
   * List UPR reports, one page at a time.
   *
   * A report is listed when the signed-in user:
   *   1. created it (created_by), in any status;
   *   2. is its preparer (prepared_by), in any status;
   *   3. is its approver (approved_by) and it is SUBMITTED, UNDER_REVIEW or APPROVED;
   *   4. is an Admin or SuperAdmin and it is APPROVED.
   * The rule is applied in the query, so total and
   * totalPages count only what the user may see, and the status filter in the query string
   * can only narrow it further. assertCanViewReport applies the same rule to one report.
   *
   * The repository does the querying and returns entities. This method maps them to
   * UprReportResponseDto so the API never exposes the entity (or the preparer's whole user
   * row) directly.
   */
  async findAll(
    query: QueryUprReportDto,
    user: JwtPayload,
  ): Promise<PaginatedResponse<UprReportResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [reports, total] = await this.uprReportRepository.findAllPaginated(
      query,
      {
        viewer: {
          userId: user.sub,
          approverVisibleStatuses: APPROVER_VISIBLE_UPR_STATUSES,
          othersVisibleStatuses: othersVisibleStatuses(user),
        },
      },
    );

    return createPaginatedResponse(
      reports.map((report) => UprReportResponseDto.fromEntity(report)),
      total,
      page,
      limit,
    );
  }

  /**
   * One UPR report by id, with its users. Same rule as findAll: its creator and preparer
   * always; its approver once SUBMITTED, UNDER_REVIEW or APPROVED; Admin and SuperAdmin once
   * APPROVED (403 otherwise).
   *
   * Soft-deleted reports are hidden by the notDeleted filter, so they are a 404.
   */
  async findOne(
    reportId: string,
    user: JwtPayload,
  ): Promise<UprReportResponseDto> {
    return UprReportResponseDto.fromEntity(
      await findViewableReport(
        this.uprReportRepository,
        reportId,
        user,
        UPR_REPORT_USERS,
      ),
    );
  }

  /**
   * One UPR report with every section, each in form order, in one response.
   *
   * Each section is loaded through its own custom repository's findByReport (the same
   * queries as the section list endpoints), so the ordering rules live in one place.
   * Soft-deleted sections are left out by their notDeleted filters. Same read rule as
   * findOne; the sections are only loaded once the user is allowed to see the report.
   */
  async findFull(
    reportId: string,
    user: JwtPayload,
  ): Promise<UprReportFullResponseDto> {
    const report = await findViewableReport(
      this.uprReportRepository,
      reportId,
      user,
      UPR_REPORT_USERS,
    );
    const em = this.uprReportRepository.getEntityManager();

    const [
      initiatives,
      best_practices,
      challenges_opportunities,
      future_goals,
    ] = await Promise.all([
      em.getRepository(UprInitiative).findByReport(reportId),
      em.getRepository(UprBestPractices).findByReport(reportId),
      em.getRepository(UprChallengesOpportunities).findByReport(reportId),
      em.getRepository(UprFutureGoal).findByReport(reportId),
    ]);

    return UprReportFullResponseDto.fromEntities(report, {
      initiatives,
      best_practices,
      challenges_opportunities,
      future_goals,
    });
  }

  /**
   * Create a UPR report header for the signed-in user.
   *
   * Everything goes through the repository's own EntityManager. The report starts as DRAFT
   * and created_by is the caller, never a value from the request body.
   *
   * prepared_by and approved_by come from the body and must be existing, active users
   * (400 otherwise). The approver may not be the preparer or the creator (400), so nobody
   * approves their own report.
   */
  async create(
    dto: CreateUprReportDto,
    createdById: string,
  ): Promise<UprReportResponseDto> {
    const em = this.uprReportRepository.getEntityManager();

    // Loading the user (rather than em.getReference) both checks it exists and gives the
    // response the creator's name without a second query after the insert.
    const createdBy = await em.findOne(User, { id: createdById });
    if (!createdBy) {
      throw new NotFoundException(`User ${createdById} not found`);
    }

    if (
      dto.approved_by === dto.prepared_by ||
      dto.approved_by === createdById
    ) {
      throw new BadRequestException(
        'The approver must be a different user from the preparer and the creator',
      );
    }

    // One query for both users. The notDeleted filter leaves out soft-deleted accounts.
    const assigned = await em.find(User, {
      id: { $in: [dto.prepared_by, dto.approved_by] },
      isActive: true,
    });
    const preparedBy = assigned.find((u) => u.id === dto.prepared_by);
    const approvedBy = assigned.find((u) => u.id === dto.approved_by);
    if (!preparedBy) {
      throw new BadRequestException(
        `prepared_by: user ${dto.prepared_by} does not exist or is inactive`,
      );
    }
    if (!approvedBy) {
      throw new BadRequestException(
        `approved_by: user ${dto.approved_by} does not exist or is inactive`,
      );
    }

    const report = this.uprReportRepository.create({
      office_name: dto.office_name,
      fiscal_year: dto.fiscal_year,
      quarter: dto.quarter,
      unit_office_profile: dto.unit_office_profile,
      quality_objective: dto.quality_objective,
      status: UprStatus.DRAFT,
      created_by: createdBy,
      prepared_by: preparedBy,
      approved_by: approvedBy,
    });

    // The creation is the first history entry (null -> DRAFT). Both rows are written in the
    // same flush, so a report never exists without its history.
    const created = em.create(UprReportStatusHistory, {
      report,
      to_status: UprStatus.DRAFT,
      changed_by: createdBy,
    });

    // persist() queues the inserts; flushReport() writes them.
    em.persist([report, created]);
    await this.flushReport(report);

    return UprReportResponseDto.fromEntity(report);
  }

  /**
   * Update the editable fields of a report. Only the user who prepared it may do this.
   *
   * Only the fields present in the body are changed. The entity's onUpdate hook sets
   * updated_at during the flush.
   */
  async update(
    reportId: string,
    dto: UpdateUprReportDto,
    user: JwtPayload,
  ): Promise<UprReportResponseDto> {
    // 404 / 403 / 409 from the shared UPR access rules. The report's users are populated for
    // the response body.
    const report = await findModifiableReport(
      this.uprReportRepository,
      reportId,
      user,
      UPR_REPORT_USERS,
    );

    // Copy only the updatable fields the client actually sent.
    const changes: Partial<Pick<UPRReport, (typeof UPDATABLE_FIELDS)[number]>> =
      {};
    for (const field of UPDATABLE_FIELDS) {
      if (dto[field] !== undefined) {
        (changes as Record<string, unknown>)[field] = dto[field];
      }
    }
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('No updatable fields were provided');
    }

    this.uprReportRepository.assign(report, changes);
    await this.flushReport(report);

    return UprReportResponseDto.fromEntity(report);
  }

  /**
   * Soft-delete a report: sets deleted_at instead of removing the row.
   *
   * Same rules as update: only the preparer, and only while DRAFT or RETURNED. The report's
   * sections and attachments are soft-deleted with it, in one transaction, so nothing is left
   * pointing at a hidden report. Once deleted, the notDeleted filter hides the report from
   * the list, update, delete and PDF endpoints, and the partial unique index frees its
   * office/year/quarter slot for a new report.
   *
   * Attachment files stay in object storage; only their rows are marked deleted.
   */
  async remove(reportId: string, user: JwtPayload): Promise<void> {
    // transactional() forks the repository's EntityManager, runs the callback in one
    // transaction and flushes the changed entities before committing.
    await this.uprReportRepository
      .getEntityManager()
      .transactional(async (em) => {
        // The transaction's own repository, so the report is loaded inside the transaction.
        const report = await findModifiableReport(
          em.getRepository(UPRReport),
          reportId,
          user,
        );

        const deletedAt = new Date();
        report.deletedAt = deletedAt;

        // Bulk UPDATEs through the ORM (nativeUpdate), one per child table. They run in the
        // same transaction; the default notDeleted filter skips rows that are already deleted.
        const children = { report: reportId };
        await em.nativeUpdate(UprInitiative, children, { deletedAt });
        await em.nativeUpdate(UprBestPractices, children, { deletedAt });
        await em.nativeUpdate(UprChallengesOpportunities, children, {
          deletedAt,
        });
        await em.nativeUpdate(UprFutureGoal, children, { deletedAt });
        await em.nativeUpdate(UprAttachment, children, { deletedAt });
      });
  }

  /**
   * Apply a status workflow action (submit, start-review, approve, return) to a report and
   * return it in its new state. The rules (who may do it, from which statuses) live in
   * utils/upr-status-workflow.ts.
   *
   * The status change and its history entry are written in one transaction: either both
   * are saved or neither is. start-review, approve and return may only be done by the
   * report's assigned approver (approved_by), checked in assertCanTransition; an admin role
   * is not enough. The approver is assigned when the report is created, so approving only
   * changes the status.
   *
   * 404 if the report is missing or soft-deleted, 403 / 409 from assertCanTransition, and
   * 409 if another request changed the status between the check and the update.
   */
  async changeStatus(
    reportId: string,
    action: UprStatusAction,
    user: JwtPayload,
    input: { remarks?: string } = {},
  ): Promise<UprReportResponseDto> {
    const { remarks } = input;
    return this.uprReportRepository
      .getEntityManager()
      .transactional(async (em) => {
        const reportRepo = em.getRepository(UPRReport);
        const report = await reportRepo.findOne(
          { id: reportId },
          { populate: [...UPR_REPORT_USERS] },
        );
        if (!report) {
          throw new NotFoundException(`UPR report ${reportId} not found`);
        }

        // A user who may not even view the report gets the same 403 as on GET, so the
        // workflow errors below never reveal the status of a report hidden from them.
        assertCanViewReport(report, user);
        const { from, to } = assertCanTransition(report, user, action);
        const previous = report.status;

        const applied = await reportRepo.transitionStatus(reportId, from, to);
        if (!applied) {
          throw new ConflictException(
            'The UPR report changed while this request was being handled; reload it and try again',
          );
        }

        em.persist(
          em.create(UprReportStatusHistory, {
            report,
            from_status: previous,
            to_status: to,
            changed_by: em.getReference(User, user.sub),
            remarks: remarks || undefined,
          }),
        );

        // The status update bypassed the identity map, so reload the row to return its new
        // state. transactional() flushes the history entry and commits after this returns.
        const updated = await em.refreshOrFail(report, {
          populate: [...UPR_REPORT_USERS],
        });
        return UprReportResponseDto.fromEntity(updated);
      });
  }

  /**
   * A report's status history, oldest first. Same read rule as GET /upr-report/:id.
   */
  async findHistory(
    reportId: string,
    user: JwtPayload,
  ): Promise<UprReportStatusHistoryResponseDto[]> {
    await findViewableReport(this.uprReportRepository, reportId, user);

    const entries = await this.uprReportRepository
      .getEntityManager()
      .getRepository(UprReportStatusHistory)
      .findByReport(reportId);
    return entries.map((e) => UprReportStatusHistoryResponseDto.fromEntity(e));
  }

  /**
   * Flush pending changes through the repository's EntityManager, turning a clash on
   * uq_upr_reports_office_period (one live report per office per fiscal year and quarter)
   * into a 409 instead of the generic one from the exception filter.
   */
  private async flushReport(report: UPRReport): Promise<void> {
    try {
      await this.uprReportRepository.getEntityManager().flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(
          `A UPR report for ${report.office_name}, FY ${report.fiscal_year} Q${report.quarter} already exists`,
        );
      }
      throw error;
    }
  }

  /**
   * Generate the PDF for a stored report.
   *
   * The sections are fetched separately rather than through `populate` because each one is a
   * plain list that has to come back in its own `sort_order` — the order the rows carry is the
   * order they were given on the form, and it is what the printed table has to show.
   *
   * Same read rule as findOne.
   */
  async generateReport(
    reportId: string,
    user: JwtPayload,
    flatten = true,
  ): Promise<StreamableFile> {
    const basic_information = await findViewableReport(
      this.uprReportRepository,
      reportId,
      user,
      UPR_REPORT_USERS,
    );

    const where = { report: basic_information };
    const orderBy = { sort_order: QueryOrder.ASC } as const;
    const [initiatives, best_practices, challenge_opportunities, future_goals] =
      await Promise.all([
        this.em.find(UprInitiative, where, {
          populate: ['attachment'],
          orderBy,
        }),
        this.em.find(UprBestPractices, where, { orderBy }),
        this.em.find(UprChallengesOpportunities, where, { orderBy }),
        this.em.find(UprFutureGoal, where, { orderBy }),
      ]);

    return renderPdfReport(
      {
        basic_information,
        initiatives,
        best_practices,
        challenge_opportunities,
        future_goals,
      },
      flatten,
    );
  }

  /**
   * Generate the format 2 PDF (Annexes A to D) for a stored report.
   *
   * Each annex is read through its own repository so the rows come back in form order (group,
   * fiscal year, funding type, then sort_order), which is the order the printed tables show.
   *
   * Same read rule as findOne.
   */
  async generateAnnexReport(
    reportId: string,
    user: JwtPayload,
  ): Promise<StreamableFile> {
    const report = await findViewableReport(
      this.uprReportRepository,
      reportId,
      user,
      UPR_REPORT_USERS,
    );

    const [
      rdie_projects,
      physical_projects,
      financial_summaries,
      fund_utilizations,
      catch_up_plans,
    ] = await Promise.all([
      this.em.getRepository(UprRdieProject).findByReport(report.id),
      this.em.getRepository(UprPhysicalProject).findByReport(report.id),
      this.em.getRepository(UprFinancialSummary).findByReport(report.id),
      this.em.getRepository(UprFundUtilization).findByReport(report.id),
      this.em.getRepository(UprCatchUpPlan).findByReport(report.id),
    ]);

    return renderAnnexPdfReport({
      basic_information: report,
      rdie_projects,
      physical_projects,
      financial_summaries,
      fund_utilizations,
      catch_up_plans,
    });
  }
}
