import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from '../../common/dto';
import { CpesEvaluationStatus } from '../enums';
import type { CpesEvaluation } from '../../database/entities/cpes-evaluation.entity';
import type { User } from '../../database/entities/user.entity';

// Query value -> entity property.
export const CPES_EVALUATION_SORT_FIELDS = {
  date_of_visit: 'dateOfVisit',
  created_at: 'createdAt',
  updated_at: 'updatedAt',
  status: 'status',
} as const;

export type CpesEvaluationSortField = keyof typeof CPES_EVALUATION_SORT_FIELDS;

const SORTABLE = Object.keys(
  CPES_EVALUATION_SORT_FIELDS,
) as CpesEvaluationSortField[];

export class QueryCpesEvaluationDto extends PaginationDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  declare page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  declare limit?: number;

  @ApiPropertyOptional({ enum: SORTABLE, default: 'date_of_visit' })
  @IsOptional()
  @IsIn(SORTABLE)
  sort?: CpesEvaluationSortField = 'date_of_visit';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc', 'ASC', 'DESC'])
  order?: string = 'desc';

  @ApiPropertyOptional({ enum: CpesEvaluationStatus })
  @IsOptional()
  @IsEnum(CpesEvaluationStatus)
  status?: CpesEvaluationStatus;
}

/** class-transformer callback: trims strings, passes anything else to the validators. */
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCpesEvaluationDto {
  @ApiProperty({ maxLength: 255, example: 'Brgy. Ampayon, Butuan City' })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  location!: string;

  @ApiProperty({ example: '2026-12-15', description: 'YYYY-MM-DD' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date_of_visit must be a date in YYYY-MM-DD format',
  })
  @IsDateString({ strict: true })
  date_of_visit!: string;

  @ApiPropertyOptional({
    description: 'Team lead user id. Defaults to the current user.',
  })
  @IsOptional()
  @IsUUID()
  team_lead_id?: string;

  @ApiProperty({ maxLength: 255 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  implementing_office!: string;
}

export class CpesEvaluationTeamLeadDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  static fromEntity(user: User): CpesEvaluationTeamLeadDto {
    const fullName = [user.firstName, user.lastName]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(' ');
    return {
      id: user.id,
      name: user.displayName?.trim() || fullName || user.email,
      email: user.email,
    };
  }
}

// A 'date' column may come back as a Date or as 'YYYY-MM-DD'; either way the response
// carries the plain calendar date.
function toDateOnly(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
}

export class CpesEvaluationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  construction_project_id!: string;

  @ApiProperty()
  location!: string;

  @ApiProperty({ example: '2026-12-15', description: 'YYYY-MM-DD' })
  date_of_visit!: string;

  @ApiProperty({ type: CpesEvaluationTeamLeadDto })
  team_lead!: CpesEvaluationTeamLeadDto;

  @ApiProperty()
  implementing_office!: string;

  @ApiProperty({ enum: CpesEvaluationStatus })
  status!: CpesEvaluationStatus;

  @ApiProperty()
  created_at!: Date;

  @ApiProperty()
  updated_at!: Date;

  /** Expects teamLead to be loaded. */
  static fromEntity(evaluation: CpesEvaluation): CpesEvaluationResponseDto {
    return {
      id: evaluation.id,
      construction_project_id: evaluation.constructionProject.id,
      location: evaluation.location,
      date_of_visit: toDateOnly(evaluation.dateOfVisit),
      team_lead: CpesEvaluationTeamLeadDto.fromEntity(evaluation.teamLead),
      implementing_office: evaluation.implementingOffice,
      status: evaluation.status,
      created_at: evaluation.createdAt,
      updated_at: evaluation.updatedAt,
    };
  }
}

/** Swagger shape of PaginatedResponse['meta']. */
export class CpesPaginationMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}

export class CpesEvaluationListResponseDto {
  @ApiProperty({ type: [CpesEvaluationResponseDto] })
  data!: CpesEvaluationResponseDto[];

  @ApiProperty({ type: CpesPaginationMetaDto })
  meta!: CpesPaginationMetaDto;
}
