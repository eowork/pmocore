import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { CpesEvaluation } from '../../database/entities';
import { CpesEvaluationRepository } from '../repository/cpes-evaluation.repository';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import { CpesEvaluationResponseDto, type QueryCpesEvaluationDto } from '../dto';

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
}
