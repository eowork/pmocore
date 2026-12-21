export enum UprStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  RETURNED = 'RETURNED',
}

export enum ChallengeOpportunityType {
  CHALLENGE = 'CHALLENGE',
  OPPORTUNITY = 'OPPORTUNITY',
}

/** Annex A: which summary a research, development, innovation or extension project is listed in. */
export enum RdieCategory {
  RESEARCH = 'RESEARCH',
  EXTENSION = 'EXTENSION',
}

/** Whether an annex project is listed under Locally or Externally Funded Projects. */
export enum UprFundingType {
  LOCAL = 'LOCAL',
  EXTERNAL = 'EXTERNAL',
}

/** Annex B (infrastructure) or Annex C (repair, maintenance and fabrication) of a physical project. */
export enum UprPhysicalAnnex {
  INFRASTRUCTURE = 'INFRASTRUCTURE',
  REPAIR = 'REPAIR',
}
