import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import {
  ConstructionProject,
  CpesEvaluation,
  User,
} from '../../database/entities';
import { CpesEvaluationStatus } from '../enums';
import { CpesEvaluationRepository } from '../repository/cpes-evaluation.repository';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CpesEvaluationResponseDto,
  type CreateCpesEvaluationDto,
  type QueryCpesEvaluationDto,
} from '../dto';

@Injectable()
export class CpesEvaluationService {
  constructor(
    @InjectRepository(CpesEvaluation)
    private readonly evaluationRepository: CpesEvaluationRepository,
  ) {}

  /** 404 if the construction project does not exist or is soft-deleted. */
  async findAllByProject(
    constructionProjectId: string,
    query: QueryCpesEvaluationDto,
  ): Promise<PaginatedResponse<CpesEvaluationResponseDto>> {
    if (
      !(await this.evaluationRepository.projectExists(constructionProjectId))
    ) {
      throw new NotFoundException(
        `Construction project ${constructionProjectId} not found`,
      );
    }

    const { page = 1, limit = 20 } = query;
    const [evaluations, total] =
      await this.evaluationRepository.findByProjectPaginated(
        constructionProjectId,
        query,
      );

    return createPaginatedResponse(
      evaluations.map((evaluation) =>
        CpesEvaluationResponseDto.fromEntity(evaluation),
      ),
      total,
      page,
      limit,
    );
  }

  /** 404 if the evaluation does not exist or its construction project is soft-deleted. */
  async findOne(id: string): Promise<CpesEvaluationResponseDto> {
    const evaluation = await this.evaluationRepository.findOneWithTeamLead(id);
    if (!evaluation) {
      throw new NotFoundException(`CPES evaluation ${id} not found`);
    }
    return CpesEvaluationResponseDto.fromEntity(evaluation);
  }

  /**
   * Creates a DRAFT evaluation for a construction project. 404 if the project does not
   * exist or is soft-deleted; 400 if the team lead is not an active user. The team lead
   * defaults to the caller.
   */
  async create(
    constructionProjectId: string,
    dto: CreateCpesEvaluationDto,
    actorId: string,
  ): Promise<CpesEvaluationResponseDto> {
    if (
      !(await this.evaluationRepository.projectExists(constructionProjectId))
    ) {
      throw new NotFoundException(
        `Construction project ${constructionProjectId} not found`,
      );
    }

    const em = this.evaluationRepository.getEntityManager();
    const teamLeadId = dto.team_lead_id ?? actorId;
    const teamLead = await em.findOne(User, { id: teamLeadId, isActive: true });
    if (!teamLead) {
      throw new BadRequestException(
        `Team lead ${teamLeadId} does not exist or is inactive`,
      );
    }

    const evaluation = em.create(CpesEvaluation, {
      constructionProject: em.getReference(
        ConstructionProject,
        constructionProjectId,
      ),
      location: dto.location,
      // Validated as YYYY-MM-DD; read as UTC midnight so the calendar date is kept.
      dateOfVisit: new Date(`${dto.date_of_visit}T00:00:00.000Z`),
      teamLead,
      implementingOffice: dto.implementing_office,
      status: CpesEvaluationStatus.DRAFT,
    });
    await em.persistAndFlush(evaluation);

    return CpesEvaluationResponseDto.fromEntity(evaluation);
  }
}
