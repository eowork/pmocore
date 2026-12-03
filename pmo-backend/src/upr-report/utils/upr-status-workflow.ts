import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { UPRReport } from '../../database/entities/upr-report.entity';
import type { JwtPayload } from '../../common/interfaces';
import { UprStatus } from '../enums';
import {
  assertReportOwner,
  isReportApprover,
  isReportAuthor,
} from './upr-report-access';

/**
 * The UPR report status workflow.
 *
 *   DRAFT ──submit──▶ SUBMITTED ──start-review──▶ UNDER_REVIEW ──approve──▶ APPROVED
 *     ▲                                                │
 *     └──────── RETURNED ◀─────────return──────────────┘
 *                  │
 *                  └──submit──▶ SUBMITTED   (after the preparer fixes it)
 *
 * submit is done by the report's creator. start-review, approve and return are done only by
 * the report's assigned approver (approved_by), whatever their role: an Admin/SuperAdmin
 * who is not the approver cannot review the report (they cannot even see it before it is
 * approved). The creator and the preparer can never review it, so nobody reviews their
 * own work. APPROVED is final.
 */
export type UprStatusAction = 'submit' | 'start-review' | 'approve' | 'return';

interface Transition {
  from: readonly UprStatus[];
  to: UprStatus;
  actor: 'preparer' | 'reviewer';
}

export const UPR_STATUS_TRANSITIONS: Readonly<
  Record<UprStatusAction, Transition>
> = {
  submit: {
    from: [UprStatus.DRAFT, UprStatus.RETURNED],
    to: UprStatus.SUBMITTED,
    actor: 'preparer',
  },
  'start-review': {
    from: [UprStatus.SUBMITTED],
    to: UprStatus.UNDER_REVIEW,
    actor: 'reviewer',
  },
  approve: {
    from: [UprStatus.UNDER_REVIEW],
    to: UprStatus.APPROVED,
    actor: 'reviewer',
  },
  return: {
    from: [UprStatus.UNDER_REVIEW],
    to: UprStatus.RETURNED,
    actor: 'reviewer',
  },
};

/**
 * Check that the user may perform action on the report in its current status, and return
 * the transition to apply.
 *
 * 403 if the user is the wrong actor (not the creator for submit; not the assigned approver,
 * or the report's own creator or preparer, for the review actions). 409 if the report is
 * not in a status the action starts from. The actor is checked first, so a user who may never perform the
 * action gets 403 whatever the status.
 */
export function assertCanTransition(
  report: UPRReport,
  user: JwtPayload,
  action: UprStatusAction,
): Transition {
  const transition = UPR_STATUS_TRANSITIONS[action];

  if (transition.actor === 'preparer') {
    assertReportOwner(report, user);
  } else {
    // Self-review is checked first, so a creator or preparer is told why.
    if (isReportAuthor(report, user)) {
      throw new ForbiddenException(`You cannot ${action} your own UPR report`);
    }
    // Only the user the creator set as approver; an admin role is not enough.
    if (!isReportApprover(report, user)) {
      throw new ForbiddenException(
        `Only the assigned approver can ${action} this UPR report`,
      );
    }
  }

  if (!transition.from.includes(report.status)) {
    throw new ConflictException(
      `Cannot ${action} a UPR report that is ${report.status}; it must be ${transition.from.join(' or ')}`,
    );
  }

  return transition;
}
