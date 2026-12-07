import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { wrap } from '@mikro-orm/core';
import type { UprInitiative } from '../../database/entities/upr-initiatives.entity';

/**
 * The initiative's supporting file, as metadata only. The storage location (bucket_name,
 * object_key) and checksum stay on the server; downloads go through a dedicated endpoint.
 */
export class InitiativeAttachmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  original_filename!: string;

  @ApiPropertyOptional({ nullable: true })
  mime_type!: string | null;

  @ApiProperty({ description: 'Size in bytes' })
  file_size!: number;

  @ApiProperty()
  attachment_type!: string;
}

/** One UPR initiative in the API response. */
export class InitiativeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The UPR report it belongs to' })
  report_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  date_conducted!: Date;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({ nullable: true })
  drive_link!: string | null;

  @ApiProperty()
  sort_order!: number;

  @ApiPropertyOptional({ type: InitiativeAttachmentDto, nullable: true })
  attachment!: InitiativeAttachmentDto | null;

  /**
   * Maps an entity to the response shape.
   *
   * report_id is read from the foreign key, so the report does not need to be loaded.
   * attachment is null when there is none, or when it was not loaded (for example it was
   * soft-deleted and the notDeleted filter hid it).
   */
  static fromEntity(initiative: UprInitiative): InitiativeResponseDto {
    const attachment = initiative.attachment;
    const attachmentLoaded = !!attachment && wrap(attachment).isInitialized();

    return {
      id: initiative.id,
      report_id: initiative.report.id,
      title: initiative.title,
      date_conducted: initiative.date_conducted,
      description: initiative.description,
      drive_link: initiative.drive_link ?? null,
      sort_order: initiative.sort_order,
      attachment: attachmentLoaded
        ? {
            id: attachment.id,
            original_filename: attachment.original_filename,
            mime_type: attachment.mime_type ?? null,
            file_size: attachment.file_size,
            attachment_type: attachment.attachment_type,
          }
        : null,
    };
  }
}
