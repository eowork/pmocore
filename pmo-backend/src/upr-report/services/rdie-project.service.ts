import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UprRdieProject, UPRReport } from '../../database/entities';
import { UprRdieProjectRepository } from '../repository/upr-rdie-project.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  CreateRdieProjectDto,
  MoveRdieProjectDto,
  QueryRdieProjectDto,
  RdieProjectResponseDto,
  ReorderRdieProjectsDto,
  UpdateRdieProjectDto,
} from '../dto';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';

// Columns that may be cleared by sending null. Null for any other field is rejected,
// since those columns are NOT NULL.
const NULLABLE_FIELDS = new Set([
  'total_cost',
  'funding_source',
  'proponent',
  'date_started',
  'target_completion',
  'status_target_pct',
  'status_actual_pct',
  'status_as_of',
  'major_accomplishments',
  'remarks',
  'mov_link',
]);

// Fields copied straight from the DTO onto the entity (null becomes undefined, i.e. NULL).
const OPTIONAL_FIELDS = [...NULLABLE_FIELDS] as const;

// The fields that decide which table (and so which sort_order sequence) a project is in.
const GROUP_FIELDS = ['category', 'fiscal_year', 'funding_type'] as const;

/**
 * Annex A projects of a UPR report. Reading is open to Admin/Staff who may view the report;
 * every change goes through findModifiableReport, so only the report's preparer can make
 * it, and only while the report is DRAFT or RETURNED.
 *
 * sort_order is counted per table: report + category + fiscal_year + funding_type.
 */
@Injectable()
export class RdieProjectService {
  constructor(
    @InjectRepository(UprRdieProject)
    private readonly projectRepo: UprRdieProjectRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * All Annex A projects of one report in print order, optionally narrowed to one table
   * by category, fiscal_year and/or funding_type. Not paginated.
   */
  async findByReport(
    query: QueryRdieProjectDto,
    user: JwtPayload,
  ): Promise<RdieProjectResponseDto[]> {
    await findViewableReport(this.uprRepo, query.report_id, user);

    const projects = (
      await this.projectRepo.findByReport(query.report_id)
    ).filter(
      (p) =>
        (query.category === undefined || p.category === query.category) &&
        (query.fiscal_year === undefined ||
          p.fiscal_year === query.fiscal_year) &&
        (query.funding_type === undefined ||
          p.funding_type === query.funding_type),
    );
    return projects.map((p) => RdieProjectResponseDto.fromEntity(p));
  }

  /** One project by id. Soft-deleted ones are a 404. */
  async findOne(id: string, user: JwtPayload): Promise<RdieProjectResponseDto> {
    const project = await this.findEntity(id);
    await findViewableReport(this.uprRepo, project.report.id, user);
    return RdieProjectResponseDto.fromEntity(project);
  }

  /** Add a project to a report, at the end of its table unless sort_order is given. */
  async create(
    dto: CreateRdieProjectDto,
    user: JwtPayload,
  ): Promise<RdieProjectResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );
    assertDateOrder(dto.date_started, dto.target_completion);

    const project = this.projectRepo.create({
      report,
      category: dto.category,
      funding_type: dto.funding_type,
      fiscal_year: dto.fiscal_year,
      title: dto.title,
      sort_order:
        dto.sort_order ??
        (await this.projectRepo.nextSortOrder(
          report.id,
          dto.category,
          dto.fiscal_year,
          dto.funding_type,
        )),
    });
    for (const field of OPTIONAL_FIELDS) {
      project[field] = dto[field] ?? undefined;
    }

    await this.projectRepo.getEntityManager().persist(project).flush();
    return RdieProjectResponseDto.fromEntity(project);
  }

  /**
   * Update a project. Only the fields sent are changed. Moving it to another table
   * (category, fiscal_year or funding_type) puts it at the end of that table unless
   * sort_order is sent too.
   */
  async update(
    id: string,
    dto: UpdateRdieProjectDto,
    user: JwtPayload,
  ): Promise<RdieProjectResponseDto> {
    const project = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, project.report.id, user);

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

    // Check against the values the row will end up with, not just the ones sent.
    assertDateOrder(
      dto.date_started !== undefined ? dto.date_started : project.date_started,
      dto.target_completion !== undefined
        ? dto.target_completion
        : project.target_completion,
    );

    const groupChanged = GROUP_FIELDS.some(
      (field) => dto[field] !== undefined && dto[field] !== project[field],
    );

    if (dto.category !== undefined) project.category = dto.category;
    if (dto.funding_type !== undefined) project.funding_type = dto.funding_type;
    if (dto.fiscal_year !== undefined) project.fiscal_year = dto.fiscal_year;
    if (dto.title !== undefined) project.title = dto.title;
    for (const field of OPTIONAL_FIELDS) {
      if (dto[field] !== undefined) project[field] = dto[field] ?? undefined;
    }

    if (dto.sort_order !== undefined) {
      project.sort_order = dto.sort_order;
    } else if (groupChanged) {
      project.sort_order = await this.projectRepo.nextSortOrder(
        project.report.id,
        project.category,
        project.fiscal_year,
        project.funding_type,
      );
    }

    await this.projectRepo.getEntityManager().flush();
    return RdieProjectResponseDto.fromEntity(project);
  }

  /** Reorder one table of a report. ids must list each of its projects exactly once. */
  async reorder(
    dto: ReorderRdieProjectsDto,
    user: JwtPayload,
  ): Promise<RdieProjectResponseDto[]> {
    return this.projectRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const projects = await this.groupOf(
        em.getRepository(UprRdieProject),
        dto.report_id,
        dto,
      );
      const ordered = reorderByIds(projects, dto.ids, 'projects in this table');

      // transactional() flushes and commits after this returns.
      return ordered.map((p) => RdieProjectResponseDto.fromEntity(p));
    });
  }

  /**
   * Move one project to a 1-based position within its own table. Returns that table in
   * its new order.
   */
  async move(
    id: string,
    dto: MoveRdieProjectDto,
    user: JwtPayload,
  ): Promise<RdieProjectResponseDto[]> {
    return this.projectRepo.getEntityManager().transactional(async (em) => {
      const repo = em.getRepository(UprRdieProject);
      const project = await repo.findOne({ id });
      if (!project) {
        throw new NotFoundException(`UPR RDIE project ${id} not found`);
      }

      const reportId = project.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const projects = moveToPosition(
        await this.groupOf(repo, reportId, project),
        id,
        dto.position,
      );
      return projects.map((p) => RdieProjectResponseDto.fromEntity(p));
    });
  }

  /** Soft-delete a project: sets deleted_at instead of removing the row. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const project = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, project.report.id, user);

    project.deletedAt = new Date();
    await this.projectRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprRdieProject> {
    const project = await this.projectRepo.findOne({ id });
    if (!project) {
      throw new NotFoundException(`UPR RDIE project ${id} not found`);
    }
    return project;
  }

  /** The live projects of one table, in sort_order. */
  private async groupOf(
    repo: UprRdieProjectRepository,
    reportId: string,
    group: Pick<UprRdieProject, (typeof GROUP_FIELDS)[number]>,
  ): Promise<UprRdieProject[]> {
    return (await repo.findByReport(reportId)).filter(
      (p) =>
        p.category === group.category &&
        p.fiscal_year === group.fiscal_year &&
        p.funding_type === group.funding_type,
    );
  }
}

/**
 * The table has a CHECK for this too, but hitting it would be a 500. YYYY-MM-DD strings
 * compare correctly as text.
 */
function assertDateOrder(
  started?: string | null,
  targetCompletion?: string | null,
): void {
  if (started && targetCompletion && targetCompletion < started) {
    throw new BadRequestException(
      'target_completion must not be before date_started',
    );
  }
}
