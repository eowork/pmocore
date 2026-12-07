import { ApiProperty } from '@nestjs/swagger';

/**
 * Lowercase letters and digits, words joined by '-' or '_', e.g. "university-operations".
 * Codes are the keys the application refers to modules and pages by, so they are normalised
 * to lowercase (toLowerTrimmed) before this is checked.
 */
export const CODE_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export const CODE_PATTERN_MESSAGE =
  'code must be lowercase letters and digits, words joined by "-" or "_"';

/** class-transformer callback: trims strings, passes anything else to the validators. */
export const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** class-transformer callback: trims and lowercases strings. */
export const toLowerTrimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Swagger shape of PaginatedResponse['meta']. */
export class PaginationMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}
