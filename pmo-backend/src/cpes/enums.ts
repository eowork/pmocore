export enum ApplicabilityStatus {
  APPLICABLE = 'APPLICABLE',
  NOT_APPLICABLE = 'NOT_APPLICABLE',
}

export enum CpesEvaluationStatus {
  DRAFT = 'DRAFT',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  APPROVED = 'APPROVED',
}

export enum CorrectiveActionStatus {
  OPEN = 'OPEN',
  SUBMITTED = 'SUBMITTED',
  UNDER_VERIFICATION = 'UNDER_VERIFICATION',
  VERIFIED = 'VERIFIED',
  CLOSED = 'CLOSED',
}

export enum CorrectiveActionItemStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTED = 'SUBMITTED',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum WorkmanshipType {
  HBWS = 'HBWS',
  IRWS = 'IRWS',
  SDWS = 'SDWS',
  RBWS = 'RBWS',
}

// Whether a workmanship field is a major or minor item of work, or neither.
export enum WorkmanshipCategory {
  MAJOR = 'MAJOR',
  MINOR = 'MINOR',
  NONE = 'NONE',
}
