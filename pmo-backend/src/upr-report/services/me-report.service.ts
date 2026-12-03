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
  UprChallengesOpportunities,
  UprFutureGoal,
  UprInitiative,
  UPRReport,
  User,
} from '../../database/entities';
import { renderPdfReport, Report } from '../utils/pdf-renderer';
import { ChallengeOpportunityType, UprStatus } from '../enums';
import { createPaginatedResponse, PaginatedResponse } from '../../common/dto';
import {
  CreateUprReportDto,
  QueryUprReportDto,
  UpdateUprReportDto,
  UprReportFullResponseDto,
  UprReportResponseDto,
} from '../dto';
import { UprReportRepository } from '../repository/upr-report.repository';
import { JwtPayload } from '../../common/interfaces';
import {
  assertCanViewReport,
  canViewAllReports,
  findModifiableReport,
} from '../utils/upr-report-access';

// The report fields a PUT may change. Anything else on the entity (status, prepared_by,
// timestamps) is never copied from the request.
const UPDATABLE_FIELDS = [
  'office_name',
  'fiscal_year',
  'quarter',
  'unit_office_profile',
  'quality_objective',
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

/**
 * Static sample used by the test-generate endpoint, shaped like a stored report so it goes
 * through the same renderer as a real one. It exists to exercise the template — a field that
 * moved or was renamed shows up here without needing a report in the database.
 */
const SAMPLE_REPORT: Report = {
  basic_information: {
    office_name: 'Project Management Office',
    fiscal_year: 2026,
    quarter: 3,
    unit_office_profile:
      'The Project Management Office oversees planning, monitoring and evaluation of all university infrastructure and operations programs across the four campuses.',
    quality_objective:
      'Deliver 90% of programmed infrastructure projects on schedule and within the approved contract cost.',
    prepared_by: { firstName: 'Juan', lastName: 'Dela Cruz' },
    created_at: new Date('2026-10-12T00:00:00Z'),
  },
  initiatives: [
    {
      title: 'Quarterly Infrastructure Review',
      date_conducted: new Date('2026-07-15T00:00:00Z'),
      description:
        'Review of physical and financial accomplishment for all ongoing construction projects.',
      attachment: { original_filename: 'minutes-and-attendance.pdf' },
    },
    {
      title: 'Operations Indicator Validation',
      date_conducted: new Date('2026-08-08T00:00:00Z'),
      description:
        'Validation of campus-submitted quarterly data against supporting documents.',
      drive_link: 'https://drive.example/validation-report',
    },
    {
      title: 'Internal Quality Audit',
      date_conducted: new Date('2026-09-22T00:00:00Z'),
      description:
        'Audit of document control and records retention for the office.',
    },
  ],
  best_practices: [
    {
      description:
        'Eighteen of twenty programmed projects reached their target physical accomplishment for the quarter.',
    },
    {
      description:
        'Disbursement reached 87% of the quarterly allotment, up from 74% last quarter.',
    },
    {
      description:
        'All four campuses submitted their operations indicators before the cut-off date.',
    },
  ],
  challenge_opportunities: [
    {
      item_type: ChallengeOpportunityType.CHALLENGE,
      description:
        'Delayed delivery of structural steel pushed back two building projects by three weeks.',
    },
    {
      item_type: ChallengeOpportunityType.CHALLENGE,
      description:
        'Incomplete supporting documents on first submission required repeated follow-up.',
    },
    {
      item_type: ChallengeOpportunityType.OPPORTUNITY,
      description:
        'Framework agreements with pre-qualified suppliers can shorten procurement lead time.',
    },
    {
      item_type: ChallengeOpportunityType.OPPORTUNITY,
      description:
        'A checklist built into the submission form would catch missing documents at entry.',
    },
  ],
  future_goals: [
    {
      initiative: 'Digitized progress reporting for construction projects',
      target_date_of_completion: '2026-12-31',
      outcomes: ['Reporting turnaround reduced from ten days to three days'],
    },
    {
      initiative: 'Campus-level data entry for operations indicators',
      target_date_of_completion: '2027-03-31',
      outcomes: ['Each campus accountable for its own quarterly figures'],
    },
  ],
};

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
   * Admin and SuperAdmin see every report; anyone else sees only the reports they prepared.
   * The restriction is applied in the query, so total and totalPages count only what the
   * user may see.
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
      { preparedById: canViewAllReports(user) ? undefined : user.sub },
    );

    return createPaginatedResponse(
      reports.map((report) => UprReportResponseDto.fromEntity(report)),
      total,
      page,
      limit,
    );
  }

  /**
   * One UPR report by id, with its preparer. Admin/SuperAdmin may read any report; anyone
   * else only one they prepared (403).
   *
   * Soft-deleted reports are hidden by the notDeleted filter, so they are a 404.
   */
  async findOne(
    reportId: string,
    user: JwtPayload,
  ): Promise<UprReportResponseDto> {
    return UprReportResponseDto.fromEntity(
      await this.findViewableReport(reportId, user),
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
    const report = await this.findViewableReport(reportId, user);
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
   * The report with its preparer, after the read check: 404 if it does not exist or is
   * soft-deleted, 403 if the user may not view it.
   */
  private async findViewableReport(
    reportId: string,
    user: JwtPayload,
  ): Promise<UPRReport> {
    const report = await this.uprReportRepository.findOne(
      { id: reportId },
      { populate: ['prepared_by'] },
    );
    if (!report) {
      throw new NotFoundException(`UPR report ${reportId} not found`);
    }
    assertCanViewReport(report, user);
    return report;
  }

  /**
   * Create a UPR report header for the signed-in user.
   *
   * Everything goes through the repository's own EntityManager. The report starts as DRAFT
   * and prepared_by is the caller, never a value from the request body.
   */
  async create(
    dto: CreateUprReportDto,
    preparedById: string,
  ): Promise<UprReportResponseDto> {
    const em = this.uprReportRepository.getEntityManager();

    // Loading the user (rather than em.getReference) both checks it exists and gives the
    // response the preparer's name without a second query after the insert.
    const preparedBy = await em.findOne(User, { id: preparedById });
    if (!preparedBy) {
      throw new NotFoundException(`User ${preparedById} not found`);
    }

    const report = this.uprReportRepository.create({
      office_name: dto.office_name,
      fiscal_year: dto.fiscal_year,
      quarter: dto.quarter,
      unit_office_profile: dto.unit_office_profile,
      quality_objective: dto.quality_objective,
      status: UprStatus.DRAFT,
      prepared_by: preparedBy,
    });

    // persist() queues the insert and returns the EntityManager; flushReport() writes it.
    em.persist(report);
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
    // 404 / 403 / 409 from the shared UPR access rules. prepared_by is populated for the
    // response body.
    const report = await findModifiableReport(
      this.uprReportRepository,
      reportId,
      user,
      ['prepared_by'],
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
   */
  async generateReport(
    reportId: string,
    flatten = true,
  ): Promise<StreamableFile> {
    const basic_information = await this.em.findOne(
      UPRReport,
      { id: reportId },
      { populate: ['prepared_by'] },
    );
    if (!basic_information) {
      throw new NotFoundException(`UPR report ${reportId} not found`);
    }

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
   * Fill the template with the static sample above and hand back the PDF.
   *
   * It goes through renderPdfReport, the same path a stored report takes, so this endpoint
   * exercises the real field mapping, font and sizing rather than a second copy of them that
   * could drift. Flattening is on by default so the result reads as a finished report; pass
   * flatten=false to get a document whose form fields are still editable.
   */
  async generateTestReport(flatten = true): Promise<StreamableFile> {
    return renderPdfReport(SAMPLE_REPORT, flatten);
  }
}
