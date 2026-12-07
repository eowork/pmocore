import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { wrap } from '@mikro-orm/core';
import { UprInitiativeRepository } from '../repository/upr-initiatives.repository';
import {
  UprAttachment,
  UprInitiative,
  UPRReport,
} from '../../database/entities';
import { UprReportRepository } from '../repository/upr-report.repository';
import {
  CreateInitiativeDto,
  InitiativeResponseDto,
  MoveInitiativeDto,
  QueryInitiativeDto,
  ReorderInitiativesDto,
  UpdateInitiativeDto,
} from '../dto';
import { JwtPayload } from '../../common/interfaces';
import {
  findModifiableReport,
  findViewableReport,
} from '../utils/upr-report-access';
import { moveToPosition, reorderByIds } from '../utils/sort-order';

// Fields of UpdateInitiativeDto that may be cleared by sending null. Null for any other
// field is rejected, since those columns are NOT NULL.
const NULLABLE_FIELDS = new Set(['drive_link', 'attachment_id']);

@Injectable()
export class InitiativeService {
  constructor(
    @InjectRepository(UprInitiative)
    private readonly initiativeRepo: UprInitiativeRepository,
    @InjectRepository(UPRReport)
    private readonly uprRepo: UprReportRepository,
  ) {}

  /**
   * One initiative by id, with its attachment metadata.
   *
   * Soft-deleted initiatives are hidden by the notDeleted filter, so they are a 404. Deleting
   * a report soft-deletes its initiatives too, so an initiative of a deleted report is also
   * a 404.
   */
  async findInitiative(
    id: string,
    user: JwtPayload,
  ): Promise<InitiativeResponseDto> {
    const initiative = await this.initiativeRepo.findOne(
      { id },
      { populate: ['attachment'] },
    );
    if (!initiative) {
      throw new NotFoundException(`UPR initiative ${id} not found`);
    }
    await findViewableReport(this.uprRepo, initiative.report.id, user);

    return InitiativeResponseDto.fromEntity(initiative);
  }

  /**
   * All initiatives of one report, in the order they appear on the form.
   *
   * Not paginated: a report holds a handful of initiatives. A report that does not exist or
   * is soft-deleted is a 404, so an empty array always means "report found, no initiatives".
   */
  async findByReport(
    query: QueryInitiativeDto,
    user: JwtPayload,
  ): Promise<InitiativeResponseDto[]> {
    // 404 if the report is missing or deleted, 403 if the user may not view it.
    await findViewableReport(this.uprRepo, query.report_id, user);

    const initiatives = await this.initiativeRepo.findByReport(query.report_id);
    return initiatives.map((initiative) =>
      InitiativeResponseDto.fromEntity(initiative),
    );
  }

  /**
   * Add an initiative to a report.
   *
   * findModifiableReport enforces the shared UPR rules: the report exists (404), the user
   * prepared it (403) and it is still DRAFT or RETURNED (409).
   */
  async create(
    dto: CreateInitiativeDto,
    user: JwtPayload,
  ): Promise<InitiativeResponseDto> {
    const report = await findModifiableReport(
      this.uprRepo,
      dto.report_id,
      user,
    );

    const attachment = dto.attachment_id
      ? await this.findLinkableAttachment(dto.attachment_id, report, user)
      : undefined;

    const initiative = this.initiativeRepo.create({
      report,
      title: dto.title,
      description: dto.description,
      date_conducted: dto.date_conducted
        ? new Date(dto.date_conducted)
        : new Date(),
      drive_link: dto.drive_link ?? undefined,
      attachment,
      sort_order:
        dto.sort_order ?? (await this.initiativeRepo.nextSortOrder(report.id)),
    });

    this.initiativeRepo.getEntityManager().persist(initiative);
    await this.flush();

    return InitiativeResponseDto.fromEntity(initiative);
  }

  /**
   * Update an initiative. The rules are checked on its parent report, so only the report's
   * preparer can do this, and only while the report is DRAFT or RETURNED.
   */
  async update(
    id: string,
    dto: UpdateInitiativeDto,
    user: JwtPayload,
  ): Promise<InitiativeResponseDto> {
    const initiative = await this.findInitiativeEntity(id);

    // initiative.report.id is the foreign key value; the report is loaded by the helper.
    const report = await findModifiableReport(
      this.uprRepo,
      initiative.report.id,
      user,
    );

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

    if (dto.title !== undefined) initiative.title = dto.title;
    if (dto.description !== undefined) {
      initiative.description = dto.description;
    }
    if (dto.date_conducted !== undefined) {
      initiative.date_conducted = new Date(dto.date_conducted);
    }
    if (dto.sort_order !== undefined) initiative.sort_order = dto.sort_order;
    if (dto.drive_link !== undefined) {
      initiative.drive_link = dto.drive_link ?? undefined;
    }

    // undefined: keep it. null: unlink it (the attachment row itself is kept). An id: link
    // that attachment instead, after the same checks as create.
    if (dto.attachment_id === null) {
      initiative.attachment = undefined;
    } else if (
      dto.attachment_id !== undefined &&
      dto.attachment_id !== initiative.attachment?.id
    ) {
      initiative.attachment = await this.findLinkableAttachment(
        dto.attachment_id,
        report,
        user,
      );
    }

    await this.flush();

    // Load the attachment (if any) for the response body.
    await this.initiativeRepo
      .getEntityManager()
      .populate(initiative, ['attachment']);
    return InitiativeResponseDto.fromEntity(initiative);
  }

  /**
   * Put a report's initiatives in a new order (drag-and-drop save).
   *
   * dto.ids must list every live initiative of the report exactly once (400 otherwise), so a
   * client working from a stale list cannot silently drop or misplace a row. Runs in one
   * transaction; the report rules come from findModifiableReport.
   */
  async reorder(
    dto: ReorderInitiativesDto,
    user: JwtPayload,
  ): Promise<InitiativeResponseDto[]> {
    return this.initiativeRepo.getEntityManager().transactional(async (em) => {
      await findModifiableReport(
        em.getRepository(UPRReport),
        dto.report_id,
        user,
      );

      const initiatives = await em
        .getRepository(UprInitiative)
        .findByReport(dto.report_id);

      const ordered = reorderByIds(initiatives, dto.ids, 'initiatives');

      // transactional() flushes and commits after this returns.
      return ordered.map((i) => InitiativeResponseDto.fromEntity(i));
    });
  }

  /**
   * Move one initiative to a 1-based position in its report's list; the rest shift around
   * it. A position past the end moves it to the end. Returns the whole list in its new order.
   */
  async move(
    id: string,
    dto: MoveInitiativeDto,
    user: JwtPayload,
  ): Promise<InitiativeResponseDto[]> {
    return this.initiativeRepo.getEntityManager().transactional(async (em) => {
      const initiativeRepo = em.getRepository(UprInitiative);
      const initiative = await initiativeRepo.findOne({ id });
      if (!initiative) {
        throw new NotFoundException(`UPR initiative ${id} not found`);
      }

      const reportId = initiative.report.id;
      await findModifiableReport(em.getRepository(UPRReport), reportId, user);

      const initiatives = moveToPosition(
        await initiativeRepo.findByReport(reportId),
        id,
        dto.position,
      );

      return initiatives.map((i) => InitiativeResponseDto.fromEntity(i));
    });
  }

  /**
   * Soft-delete an initiative: sets deleted_at instead of removing the row. Same rules as
   * update. Its attachment is soft-deleted with it, so the file can no longer be linked to
   * another initiative; the file itself stays in object storage.
   */
  async remove(id: string, user: JwtPayload): Promise<void> {
    await this.initiativeRepo.getEntityManager().transactional(async (em) => {
      const initiative = await em
        .getRepository(UprInitiative)
        .findOne({ id }, { populate: ['attachment'] });
      if (!initiative) {
        throw new NotFoundException(`UPR initiative ${id} not found`);
      }

      await findModifiableReport(
        em.getRepository(UPRReport),
        initiative.report.id,
        user,
      );

      const deletedAt = new Date();
      initiative.deletedAt = deletedAt;
      // An attachment that is already soft-deleted is filtered out of the populate and left
      // as an unloaded reference; only a loaded one is marked.
      if (
        initiative.attachment &&
        wrap(initiative.attachment).isInitialized()
      ) {
        initiative.attachment.deletedAt = deletedAt;
      }
    });
  }

  private async findInitiativeEntity(id: string): Promise<UprInitiative> {
    const initiative = await this.initiativeRepo.findOne({ id });
    if (!initiative) {
      throw new NotFoundException(`UPR initiative ${id} not found`);
    }
    return initiative;
  }

  /**
   * An attachment may be linked to an initiative only if the current user uploaded it and it
   * belongs to the same report (or to no report yet, in which case it is claimed for this
   * one). Soft-deleted attachments are hidden by the notDeleted filter, so they are a 404.
   */
  private async findLinkableAttachment(
    attachmentId: string,
    report: UPRReport,
    user: JwtPayload,
  ): Promise<UprAttachment> {
    const attachment = await this.initiativeRepo
      .getEntityManager()
      .findOne(UprAttachment, { id: attachmentId });
    if (!attachment) {
      throw new NotFoundException(`UPR attachment ${attachmentId} not found`);
    }
    if (attachment.uploaded_by.id !== user.sub) {
      throw new BadRequestException(
        'Only an attachment you uploaded can be linked',
      );
    }
    if (attachment.report && attachment.report.id !== report.id) {
      throw new BadRequestException(
        'The attachment belongs to a different UPR report',
      );
    }
    attachment.report ??= report;
    return attachment;
  }

  /**
   * Flush through the repository's EntityManager. upr_initiatives.attachment_id is unique
   * (one-to-one), so linking an attachment that another initiative already uses is a 409.
   */
  private async flush(): Promise<void> {
    try {
      await this.initiativeRepo.getEntityManager().flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(
          'The attachment is already linked to another initiative',
        );
      }
      throw error;
    }
  }
}
