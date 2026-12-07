import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { SystemModule } from '../../database/entities/system-module.entity';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreateSystemModuleDto,
  QuerySystemModuleDto,
  SystemModuleResponseDto,
  UpdateSystemModuleDto,
} from '../dto';
import { SystemModuleRepository } from '../repository/system-module.repository';

@Injectable()
export class SystemModuleService {
  constructor(
    @InjectRepository(SystemModule)
    private readonly systemModuleRepository: SystemModuleRepository,
  ) {}

  async findAll(
    query: QuerySystemModuleDto,
  ): Promise<PaginatedResponse<SystemModuleResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [modules, total] =
      await this.systemModuleRepository.findAllPaginated(query);
    return createPaginatedResponse(
      modules.map((m) => SystemModuleResponseDto.fromEntity(m)),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string): Promise<SystemModuleResponseDto> {
    return SystemModuleResponseDto.fromEntity(await this.findOrFail(id));
  }

  /** 409 if the code is taken; checked up front and again by the unique constraint on flush. */
  async create(dto: CreateSystemModuleDto): Promise<SystemModuleResponseDto> {
    await this.assertCodeFree(dto.code);

    const module = this.systemModuleRepository.create({
      name: dto.name,
      code: dto.code,
      description: dto.description ?? null,
      sort_order: dto.sort_order ?? 0,
      is_active: dto.is_active ?? true,
    });
    this.systemModuleRepository.getEntityManager().persist(module);
    await this.flush(module.code);
    return SystemModuleResponseDto.fromEntity(module);
  }

  /** Only the fields sent are changed. 409 if a new code is taken by another module. */
  async update(
    id: string,
    dto: UpdateSystemModuleDto,
  ): Promise<SystemModuleResponseDto> {
    const module = await this.findOrFail(id);

    if (dto.code !== undefined && dto.code !== module.code) {
      await this.assertCodeFree(dto.code, id);
    }

    this.systemModuleRepository.assign(module, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.code !== undefined && { code: dto.code }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
    });
    await this.flush(module.code);
    return SystemModuleResponseDto.fromEntity(module);
  }

  /**
   * Deletes a module that nothing uses yet. Its pages and user assignments would be deleted
   * with it by the database (on delete cascade), silently revoking users' access, so a module
   * that has any is refused with 409; deactivate it (is_active = false) instead.
   */
  async remove(id: string): Promise<void> {
    const module = await this.findOrFail(id);

    const { pages, assignments } =
      await this.systemModuleRepository.countDependents(id);
    if (pages > 0 || assignments > 0) {
      throw new ConflictException(
        `System module "${module.code}" has ${pages} page(s) and ${assignments} user assignment(s); deactivate it instead of deleting it`,
      );
    }

    await this.systemModuleRepository.getEntityManager().remove(module).flush();
  }

  private async findOrFail(id: string): Promise<SystemModule> {
    const module = await this.systemModuleRepository.findOne({ id });
    if (!module) {
      throw new NotFoundException(`System module ${id} not found`);
    }
    return module;
  }

  private async assertCodeFree(code: string, exceptId?: string): Promise<void> {
    const existing = await this.systemModuleRepository.findByCode(code);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        `System module code "${code}" already exists`,
      );
    }
  }

  // The unique constraint still catches two requests racing past assertCodeFree.
  private async flush(code: string): Promise<void> {
    try {
      await this.systemModuleRepository.getEntityManager().flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(
          `System module code "${code}" already exists`,
        );
      }
      throw error;
    }
  }
}
