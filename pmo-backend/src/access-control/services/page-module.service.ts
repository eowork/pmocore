import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { UniqueConstraintViolationException } from '@mikro-orm/postgresql';
import { PageModule } from '../../database/entities/page-module.entity';
import { SystemModule } from '../../database/entities/system-module.entity';
import {
  createPaginatedResponse,
  type PaginatedResponse,
} from '../../common/dto';
import {
  CreatePageModuleDto,
  PageModuleResponseDto,
  QueryPageModuleDto,
  UpdatePageModuleDto,
} from '../dto';
import { PageModuleRepository } from '../repository/page-module.repository';

@Injectable()
export class PageModuleService {
  constructor(
    @InjectRepository(PageModule)
    private readonly pageModuleRepository: PageModuleRepository,
  ) {}

  async findAll(
    query: QueryPageModuleDto,
  ): Promise<PaginatedResponse<PageModuleResponseDto>> {
    const { page = 1, limit = 20 } = query;
    const [pages, total] =
      await this.pageModuleRepository.findAllPaginated(query);
    return createPaginatedResponse(
      pages.map((p) => PageModuleResponseDto.fromEntity(p)),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string): Promise<PageModuleResponseDto> {
    return PageModuleResponseDto.fromEntity(await this.findOrFail(id));
  }

  /** 400 if the module does not exist; 409 if the code is taken. */
  async create(dto: CreatePageModuleDto): Promise<PageModuleResponseDto> {
    const module = await this.loadModule(dto.module_id);
    await this.assertCodeFree(dto.code);

    const page = this.pageModuleRepository.create({
      module,
      name: dto.name,
      code: dto.code,
      route: dto.route,
      description: dto.description ?? null,
      sort_order: dto.sort_order ?? 0,
      is_active: dto.is_active ?? true,
    });
    this.pageModuleRepository.getEntityManager().persist(page);
    await this.flush(page.code);
    return PageModuleResponseDto.fromEntity(page);
  }

  /**
   * Only the fields sent are changed. 409 if a new code is taken, or if the page is moved
   * to another module while users are granted it: each grant hangs off the user's
   * assignment to the old module, so moving the page would leave them pointing at the
   * wrong module.
   */
  async update(
    id: string,
    dto: UpdatePageModuleDto,
  ): Promise<PageModuleResponseDto> {
    const page = await this.findOrFail(id);

    if (dto.module_id !== undefined && dto.module_id !== page.module.id) {
      const { assignments } =
        await this.pageModuleRepository.countDependents(id);
      if (assignments > 0) {
        throw new ConflictException(
          `Page "${page.code}" is granted to ${assignments} user assignment(s); remove those grants before moving it to another module`,
        );
      }
      page.module = await this.loadModule(dto.module_id);
    }

    if (dto.code !== undefined && dto.code !== page.code) {
      await this.assertCodeFree(dto.code, id);
    }

    this.pageModuleRepository.assign(page, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.code !== undefined && { code: dto.code }),
      ...(dto.route !== undefined && { route: dto.route }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
    });
    await this.flush(page.code);
    return PageModuleResponseDto.fromEntity(page);
  }

  /**
   * Deletes a page nothing uses yet. Deleting it would also delete its user grants (on
   * delete cascade) and unlink its permissions (on delete set null), silently changing who
   * can do what, so a page that has any is refused with 409; deactivate it instead.
   */
  async remove(id: string): Promise<void> {
    const page = await this.findOrFail(id);

    const { assignments, permissions } =
      await this.pageModuleRepository.countDependents(id);
    if (assignments > 0 || permissions > 0) {
      throw new ConflictException(
        `Page "${page.code}" has ${assignments} user grant(s) and ${permissions} permission(s); deactivate it instead of deleting it`,
      );
    }

    await this.pageModuleRepository.getEntityManager().remove(page).flush();
  }

  private async findOrFail(id: string): Promise<PageModule> {
    const page = await this.pageModuleRepository.findOne(
      { id },
      { populate: ['module'] },
    );
    if (!page) {
      throw new NotFoundException(`Page module ${id} not found`);
    }
    return page;
  }

  // A module id in the body that does not exist is a bad request, not a missing resource.
  private async loadModule(moduleId: string): Promise<SystemModule> {
    const module = await this.pageModuleRepository
      .getEntityManager()
      .findOne(SystemModule, { id: moduleId });
    if (!module) {
      throw new BadRequestException(`System module ${moduleId} not found`);
    }
    return module;
  }

  private async assertCodeFree(code: string, exceptId?: string): Promise<void> {
    const existing = await this.pageModuleRepository.findByCode(code);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(`Page module code "${code}" already exists`);
    }
  }

  // The unique constraint still catches two requests racing past assertCodeFree.
  private async flush(code: string): Promise<void> {
    try {
      await this.pageModuleRepository.getEntityManager().flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException(
          `Page module code "${code}" already exists`,
        );
      }
      throw error;
    }
  }
}
