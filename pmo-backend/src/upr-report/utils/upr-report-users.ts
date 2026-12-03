/**
 * The user relations of a UPR report. Populated together wherever a report is returned or
 * printed, so the response and the PDF have every user's name.
 */
export const UPR_REPORT_USERS = [
  'created_by',
  'prepared_by',
  'approved_by',
] as const;

export type UprReportUserRelation = (typeof UPR_REPORT_USERS)[number];
