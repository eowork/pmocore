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

/** Annex D fund groups: Regular Agency Funds, Internally Generated Funds, Business Related Funds. */
export enum UprFund {
  RAF = 'RAF',
  IGF = 'IGF',
  BRF = 'BRF',
}

/** Annex D expense classes: Personnel Services, Maintenance and Other Operating Expenses, Capital Outlay. */
export enum UprExpenseClass {
  PS = 'PS',
  MOOE = 'MOOE',
  CO = 'CO',
}

/** The Annex D table a fund utilization row belongs to. */
export enum UprFundUtilizationSection {
  /** D.2 Regular Agency Funds: Programs. */
  RAF_PROGRAM = 'RAF_PROGRAM',
  /** D.2 Regular Agency Funds: Locally Funded Projects (LFPs). */
  LFP = 'LFP',
  /** D.3 Internally Generated Funds: Programs. */
  IGF_PROGRAM = 'IGF_PROGRAM',
  /** D.4 Business Related Funds: a single row per report. */
  BRF = 'BRF',
  /** D.6 Externally Funded Projects. */
  EFP = 'EFP',
}

/** D.5 row groups: Current Appropriations and Continuing Appropriations. */
export enum UprAppropriationType {
  CURRENT = 'CURRENT',
  CONTINUING = 'CONTINUING',
}
