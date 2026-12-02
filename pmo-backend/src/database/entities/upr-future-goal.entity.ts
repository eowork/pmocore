import {
  EntityRepositoryType,
  ArrayType,
  Entity,
  Filter,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
} from '@mikro-orm/core';
import { UPRReport } from './upr-report.entity';
import { UprFutureGoalRepository } from '../../upr-report/repository/upr-future-goal.repository';

@Filter({ name: 'notDeleted', cond: { deletedAt: null }, default: true })
@Entity({
  tableName: 'upr_future_goals',
  repository: () => UprFutureGoalRepository,
})
export class UprFutureGoal {
  // Types em.getRepository() as the custom repository.
  [EntityRepositoryType]?: UprFutureGoalRepository;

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

  @Property({ type: 'text' })
  initiative!: string;

  // A Postgres date column. MikroORM 6 hydrates it as a 'YYYY-MM-DD' string, not a Date.
  @Property({ type: 'date', nullable: true })
  target_date_of_completion?: string;

  // ArrayType is rendered as a native text[] by the Postgres platform. The initializer keeps
  // a goal with no outcomes from inserting null into a NOT NULL column.
  @Property({ type: ArrayType })
  outcomes: string[] = [];

  @Property({ type: 'integer' })
  sort_order!: number;

  @Property({ columnType: 'timestamptz', nullable: true })
  deletedAt?: Date;
}
