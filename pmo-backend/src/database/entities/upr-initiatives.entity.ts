import {
  EntityRepositoryType,
  Entity,
  Filter,
  Index,
  ManyToOne,
  OneToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { UPRReport } from './upr-report.entity';
import { UprAttachment } from './upr-attachment.entity';
import { UprInitiativeRepository } from '../../upr-report/repository/upr-initiatives.repository';

@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_initiatives',
  repository: () => UprInitiativeRepository,
})
export class UprInitiative {
  // Types em.getRepository() as the custom repository.
  [EntityRepositoryType]?: UprInitiativeRepository;

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  // Indexed because these rows are only ever read through their parent report.
  @Index()
  @ManyToOne(() => UPRReport, {
    fieldName: 'report_id',
    deleteRule: 'cascade',
    updateRule: 'cascade',
  })
  report!: UPRReport;

  @Property({ type: 'string', length: 150 })
  title!: string;

  // defaultRaw covers rows written outside the ORM; the initializer covers the ORM itself,
  // which would otherwise hand back an entity whose date is still undefined until refetched.
  @Property({ columnType: 'timestamptz', defaultRaw: 'now()' })
  date_conducted: Date = new Date();

  @Property({ type: 'text' })
  description!: string;

  @Property({ type: 'text', nullable: true })
  drive_link?: string;

  // The supporting file, when one was uploaded. set null rather than cascade: losing the
  // attachment must not take the initiative text with it.
  @OneToOne(() => UprAttachment, {
    fieldName: 'attachment_id',
    nullable: true,
    deleteRule: 'set null',
    updateRule: 'cascade',
    owner: true,
  })
  attachment?: UprAttachment;

  @Property({ type: 'integer' })
  sort_order!: number;

  @Property({ columnType: 'timestamptz', nullable: true })
  deletedAt?: Date;
}
