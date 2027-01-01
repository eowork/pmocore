import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager } from '@mikro-orm/postgresql';
import {
  ConstructionProject,
  RepairProject,
  UprPhysicalProject,
  UPRReport,
} from '../../database/entities';
import { UprPhysicalProjectRepository } from '../repository/upr-physical-project.repository';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  CreatePhysicalProjectDto,
  MovePhysicalProjectDto,
  PhysicalProjectResponseDto,
  QueryPhysicalProjectDto,
  ReorderPhysicalProjectsDto,
  UpdatePhysicalProjectDto,
} from '../dto';
import { UprFundingType, UprPhysicalAnnex } from '../enums';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';

// Plain columns copied straight from the DTO onto the entity (null becomes NULL).
const OPTIONAL_FIELDS = [
  'original_cost',
  'revised_cost',
  'revised_cost_vo_no',
  'date_started',
  'contractor',
  'original_completion',
  'revised_completion',
  'revised_completion_vo_no',
  'status_target_pct',
  'status_actual_pct',
  'status_as_of',
  'remarks',
  'details',
  'mov_link',
] as const;

// Fields of UpdatePhysicalProjectDto that may be cleared by sending null. Null for any
// other field is rejected, since those columns are NOT NULL.
const NULLABLE_FIELDS = new Set<string>([
  ...OPTIONAL_FIELDS,
  'funding_type',
  'construction_project_id',
  'repair_project_id',
]);

// The fields that decide which table (and so which sort_order sequence) a project is in.
const GROUP_FIELDS = ['annex', 'fiscal_year', 'funding_type'] as const;

/** The annex-specific values of a row, as they will be after a create or update. */
interface AnnexValues {
  annex: UprPhysicalAnnex;
  funding_type?: UprFundingType | null;
  remarks?: string | null;
  details?: string | null;
  construction_project_id?: string | null;
  repair_project_id?: string | null;
  date_started?: string | null;
  original_completion?: string | null;
  revised_completion?: string | null;
}

/**
 * Annex B (infrastructure) and Annex C (repair, maintenance and fabrication) projects of a
 * UPR report. Reading is open to Admin/Staff who may view the report; every change goes
 * through findModifiableReport, so only the report's preparer can make it, and only while
 * the report is DRAFT or RETURNED.
 *
 * sort_order is counted per table: report + annex + fiscal_year + funding_type.
 */
@Injectable()
export class PhysicalProjectService {
  constructor(
    @InjectRepository(UprPhysicalProject)
    private readonly projectRepo: UprPhysicalProjectRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * All Annex B/C projects of one report in print order, optionally narrowed to one table
   * by annex, fiscal_year and/or funding_type. Not paginated.
   */
  async findByReport(
    query: QueryPhysicalProjectDto,
    user: JwtPayload,
  ): Promise<PhysicalProjectResponseDto[]> {
    await findViewableReport(this.uprRepo, query.report_id, user);

    const projects = (
      await this.projectRepo.findByReport(query.report_id, query.annex)
    ).filter(
      (p) =>
        (query.fiscal_year === undefined ||
          p.fiscal_year === query.fiscal_year) &&
        (query.funding_type === undefined ||
          p.funding_type === query.funding_type),
    );
    return projects.map((p) => PhysicalProjectResponseDto.fromEntity(p));
  }

  /** One project by id. Soft-deleted ones are a 404. */
  async findOne(
    id: string,
    user: JwtPayload,
  ): Promise<PhysicalProjectResponseDto> {
    const project = await this.findEntity(id);
    await findViewableReport(this.uprRepo, project.report.id, user);
    return PhysicalProjectResponseDto.fromEntity(project);
  }

  /** Add a project to a report, at the end of its table unless sort_order is given. */
  async create(
    dto: CreatePhysicalProjectDto,
    user: JwtPayload,
  ): Promise<PhysicalProjectResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );
    assertAnnexRules(dto);

    const em = this.projectRepo.getEntityManager();
    const fundingType = dto.funding_type ?? undefined;
    const project = this.projectRepo.create({
      report,
      annex: dto.annex,
      funding_type: fundingType,
      fiscal_year: dto.fiscal_year,
      title: dto.title,
      sort_order:
        dto.sort_order ??
        (await this.projectRepo.nextSortOrder(
          report.id,
          dto.annex,
          dto.fiscal_year,
          fundingType ?? null,
        )),
    });
    for (const field of OPTIONAL_FIELDS) {
      project[field] = dto[field] ?? undefined;
    }
    await this.applyLinks(em, project, dto);

    await em.persist(project).flush();
    return PhysicalProjectResponseDto.fromEntity(project);
  }

  /**
   * Update a project. Only the fields sent are changed. Moving it to another table (annex,
   * fiscal_year or funding_type) puts it at the end of that table unless sort_order is
   * sent too.
   */
  async update(
    id: string,
    dto: UpdatePhysicalProjectDto,
    user: JwtPayload,
  ): Promise<PhysicalProjectResponseDto> {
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

    // Check the annex and date rules against the row as it will be, not just what was sent.
    const pick = <K extends keyof AnnexValues>(
      key: K,
      current: AnnexValues[K],
    ): AnnexValues[K] =>
      (dto as AnnexValues)[key] !== undefined
        ? (dto as AnnexValues)[key]
        : current;
    assertAnnexRules({
      annex: pick('annex', project.annex) as UprPhysicalAnnex,
      funding_type: pick('funding_type', project.funding_type),
      remarks: pick('remarks', project.remarks),
      details: pick('details', project.details),
      construction_project_id: pick(
        'construction_project_id',
        project.construction_project?.id,
      ),
      repair_project_id: pick('repair_project_id', project.repair_project?.id),
      date_started: pick('date_started', project.date_started),
      original_completion: pick(
        'original_completion',
        project.original_completion,
      ),
      revised_completion: pick(
        'revised_completion',
        project.revised_completion,
      ),
    });

    const groupChanged = GROUP_FIELDS.some(
      (field) =>
        dto[field] !== undefined &&
        (dto[field] ?? undefined) !== project[field],
    );

    const em = this.projectRepo.getEntityManager();
    if (dto.annex !== undefined) project.annex = dto.annex;
    if (dto.funding_type !== undefined) {
      project.funding_type = dto.funding_type ?? undefined;
    }
    if (dto.fiscal_year !== undefined) project.fiscal_year = dto.fiscal_year;
    if (dto.title !== undefined) project.title = dto.title;
    for (const field of OPTIONAL_FIELDS) {
      if (dto[field] !== undefined) project[field] = dto[field] ?? undefined;
    }
    await this.applyLinks(em, project, dto);

    if (dto.sort_order !== undefined) {
      project.sort_order = dto.sort_order;
    } else if (groupChanged) {
      project.sort_order = await this.projectRepo.nextSortOrder(
        project.report.id,
        project.annex,
        project.fiscal_year,
        project.funding_type ?? null,
      );
    }

    await em.flush();
    return PhysicalProjectResponseDto.fromEntity(project);
  }

  /** Reorder one table of a report. ids must list each of its projects exactly once. */
  async reorder(
    dto: ReorderPhysicalProjectsDto,
    user: JwtPayload,
  ): Promise<PhysicalProjectResponseDto[]> {
    assertFundingTypeForAnnex(dto.annex, dto.funding_type);

    return this.projectRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const projects = await this.groupOf(
        em.getRepository(UprPhysicalProject),
        dto.report_id,
        {
          annex: dto.annex,
          fiscal_year: dto.fiscal_year,
          funding_type: dto.funding_type ?? undefined,
        },
      );
      const ordered = reorderByIds(projects, dto.ids, 'projects in this table');

      // transactional() flushes and commits after this returns.
      return ordered.map((p) => PhysicalProjectResponseDto.fromEntity(p));
    });
  }

  /**
   * Move one project to a 1-based position within its own table. Returns that table in
   * its new order.
   */
  async move(
    id: string,
    dto: MovePhysicalProjectDto,
    user: JwtPayload,
  ): Promise<PhysicalProjectResponseDto[]> {
    return this.projectRepo.getEntityManager().transactional(async (em) => {
      const repo = em.getRepository(UprPhysicalProject);
      const project = await repo.findOne({ id });
      if (!project) {
        throw new NotFoundException(`UPR physical project ${id} not found`);
      }

      const reportId = project.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const projects = moveToPosition(
        await this.groupOf(repo, reportId, project),
        id,
        dto.position,
      );
      return projects.map((p) => PhysicalProjectResponseDto.fromEntity(p));
    });
  }

  /** Soft-delete a project: sets deleted_at instead of removing the row. */
  async remove(id: string, user: JwtPayload): Promise<void> {
    const project = await this.findEntity(id);
    await findModifiableReport(this.uprRepo, project.report.id, user);

    project.deletedAt = new Date();
    await this.projectRepo.getEntityManager().flush();
  }

  private async findEntity(id: string): Promise<UprPhysicalProject> {
    const project = await this.projectRepo.findOne({ id });
    if (!project) {
      throw new NotFoundException(`UPR physical project ${id} not found`);
    }
    return project;
  }

  /**
   * Set the prefill links that were sent. A link to a project that does not exist (or is
   * soft-deleted) is a 400. null clears the link.
   */
  private async applyLinks(
    em: EntityManager,
    project: UprPhysicalProject,
    dto: Pick<
      UpdatePhysicalProjectDto,
      'construction_project_id' | 'repair_project_id'
    >,
  ): Promise<void> {
    if (dto.construction_project_id !== undefined) {
      project.construction_project = dto.construction_project_id
        ? await findLinked(
            em,
            ConstructionProject,
            dto.construction_project_id,
            'construction_project_id',
          )
        : undefined;
    }
    if (dto.repair_project_id !== undefined) {
      project.repair_project = dto.repair_project_id
        ? await findLinked(
            em,
            RepairProject,
            dto.repair_project_id,
            'repair_project_id',
          )
        : undefined;
    }
  }

  /** The live projects of one table, in sort_order. */
  private async groupOf(
    repo: UprPhysicalProjectRepository,
    reportId: string,
    group: Pick<UprPhysicalProject, (typeof GROUP_FIELDS)[number]>,
  ): Promise<UprPhysicalProject[]> {
    return (await repo.findByReport(reportId, group.annex)).filter(
      (p) =>
        p.fiscal_year === group.fiscal_year &&
        (p.funding_type ?? null) === (group.funding_type ?? null),
    );
  }
}

async function findLinked<T extends ConstructionProject | RepairProject>(
  em: EntityManager,
  entity: new () => T,
  id: string,
  field: string,
): Promise<T> {
  const found = await em.findOne(entity, { id } as never);
  if (!found) {
    throw new BadRequestException(`${field} ${id} does not exist`);
  }
  return found as T;
}

function assertFundingTypeForAnnex(
  annex: UprPhysicalAnnex,
  fundingType?: UprFundingType | null,
): void {
  if (annex === UprPhysicalAnnex.INFRASTRUCTURE && !fundingType) {
    throw new BadRequestException(
      'funding_type is required for INFRASTRUCTURE projects',
    );
  }
  if (annex === UprPhysicalAnnex.REPAIR && fundingType) {
    throw new BadRequestException(
      'funding_type must be empty for REPAIR projects',
    );
  }
}

/**
 * The table's CHECK constraints enforce the same rules, but hitting them would be a 500.
 * YYYY-MM-DD strings compare correctly as text.
 */
function assertAnnexRules(values: AnnexValues): void {
  assertFundingTypeForAnnex(values.annex, values.funding_type);

  const notAllowed =
    values.annex === UprPhysicalAnnex.INFRASTRUCTURE
      ? (['details', 'repair_project_id'] as const)
      : (['remarks', 'construction_project_id'] as const);
  const present = notAllowed.filter((field) => values[field]);
  if (present.length > 0) {
    throw new BadRequestException(
      `${present.join(', ')} must be empty for ${values.annex} projects`,
    );
  }

  const started = values.date_started;
  for (const field of ['original_completion', 'revised_completion'] as const) {
    const completion = values[field];
    if (started && completion && completion < started) {
      throw new BadRequestException(`${field} must not be before date_started`);
    }
  }
}
