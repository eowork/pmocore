import { StreamableFile } from '@nestjs/common';
import {
  RdieCategory,
  UprAppropriationType,
  UprExpenseClass,
  UprFund,
  UprFundingType,
  UprFundUtilizationSection,
  UprPhysicalAnnex,
} from '../enums';
import { htmlToPdf } from './pdf-browser';
import { loadAssets, text } from './pdf-renderer';
import { percentOf, sumAmounts } from './decimal';

/*
 * The UPR quarterly report, format 2 (Annexes A to D), printed by headless Chromium.
 *
 * The page reproduces src/me-pdf/template/upr-quarterly-report-format-2.pdf: a landscape
 * 13 x 8.5 in page, the same column widths, greys and section order, measured in points off
 * that template's form fields. Each table starts on its own page as on the template. Rows
 * grow with their text; a table whose data fits on one page is filled to the bottom with
 * empty rows, one that does not continues on the next page with its headings repeated.
 *
 * Annex A and B print one "Summary for F.Y." block per fiscal year found in the rows (the
 * report's own year when there are none), so carried-over projects keep their year.
 *
 * The input is described by what the form prints, so the stored entities satisfy it as they
 * are. Percentages and totals are computed here from the stored amounts.
 */

// ---------------------------------------------------------------------------------------------
// Input.
// ---------------------------------------------------------------------------------------------

type Amount = string | null | undefined;
type Day = string | null | undefined;

export interface AnnexBasicInformation {
  office_name: string;
  fiscal_year: number;
  quarter: number;
}

export interface AnnexRdieProject {
  category: RdieCategory;
  funding_type: UprFundingType;
  fiscal_year: number;
  title: string;
  total_cost?: Amount;
  funding_source?: string | null;
  proponent?: string | null;
  date_started?: Day;
  target_completion?: Day;
  status_target_pct?: Amount;
  status_actual_pct?: Amount;
  status_as_of?: Day;
  major_accomplishments?: string | null;
  remarks?: string | null;
  mov_link?: string | null;
}

export interface AnnexPhysicalProject {
  annex: UprPhysicalAnnex;
  funding_type?: UprFundingType | null;
  fiscal_year: number;
  title: string;
  original_cost?: Amount;
  revised_cost?: Amount;
  revised_cost_vo_no?: string | null;
  date_started?: Day;
  contractor?: string | null;
  original_completion?: Day;
  revised_completion?: Day;
  revised_completion_vo_no?: string | null;
  status_target_pct?: Amount;
  status_actual_pct?: Amount;
  status_as_of?: Day;
  remarks?: string | null;
  details?: string | null;
  mov_link?: string | null;
}

export interface AnnexFinancialSummary {
  fund: UprFund;
  expense_class: UprExpenseClass;
  allocation?: Amount;
  obligation?: Amount;
  disbursement?: Amount;
}

export interface AnnexFundUtilization {
  section: UprFundUtilizationSection;
  name?: string | null;
  allotment?: Amount;
  target?: Amount;
  obligation?: Amount;
  disbursement?: Amount;
}

export interface AnnexCatchUpPlan {
  appropriation_type: UprAppropriationType;
  fiscal_year: number;
  appropriation_ps?: Amount;
  appropriation_mooe?: Amount;
  appropriation_co?: Amount;
  allotment_ps?: Amount;
  allotment_mooe?: Amount;
  allotment_co?: Amount;
  unreleased_ps?: Amount;
  unreleased_mooe?: Amount;
  unreleased_co?: Amount;
  reasons_underspending?: string | null;
  catch_up_plans?: string | null;
  facilitating_factors?: string | null;
  ways_forward?: string | null;
}

/** Everything format 2 prints, each list already in form order. */
export interface AnnexReport {
  basic_information: AnnexBasicInformation;
  rdie_projects: AnnexRdieProject[];
  physical_projects: AnnexPhysicalProject[];
  financial_summaries: AnnexFinancialSummary[];
  fund_utilizations: AnnexFundUtilization[];
  catch_up_plans: AnnexCatchUpPlan[];
}

// ---------------------------------------------------------------------------------------------
// Page geometry, in points, measured off the template.
// ---------------------------------------------------------------------------------------------

const PAGE_WIDTH = 936; // 13 in
const PAGE_HEIGHT = 612; // 8.5 in
// The annex tables run from x = 57.5 to x = 882.5.
const MARGIN_LEFT = 57.5;
const MARGIN_RIGHT = 53.5;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT; // 825
const MARGIN_TOP = 96;
const MARGIN_BOTTOM = 62;
const CONTENT_HEIGHT = PAGE_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM;

// The header PNG holds the CSU block and the logos side by side. The landscape template
// puts the CSU block at the left edge and the logos at the right, so the image is drawn as
// two slices (pixel boxes measured off CSU_PMO_Official_Header.png).
const HEADER_IMAGE = { width: 653, height: 120 };
const HEADER_SCALE = 0.62; // points per image pixel
const HEADER_LEFT_SLICE = { x: 6, y: 8, width: 367, height: 108 };
const HEADER_RIGHT_SLICE = { x: 389, y: 12, width: 255, height: 100 };
const HEADER_LEFT_AT = { left: 14, top: 8 };
const HEADER_RIGHT_AT = { right: 51, top: 18 };

// Smallest row on the template; empty rows are drawn at this height.
const ROW_HEIGHT = 19;
// Empty rows rendered after each table's data: more than a page can hold, so that
// prepareForPrint can keep just the ones that fill the table's page.
const PAD_ROWS = Math.ceil(CONTENT_HEIGHT / ROW_HEIGHT) + 1;

// Column widths, from the template's field boxes.
const COLS_A = [
  35.4, 71.6, 63.4, 64.2, 70.3, 50, 71.5, 62.3, 71, 106.6, 64.1, 94.6,
];
const COLS_B = [
  28.7, 78.2, 63.6, 64, 70.4, 85, 70.8, 56.8, 56.6, 56.8, 85, 109.1,
];
const COLS_C = [
  35.5, 71.4, 63.6, 64, 56.2, 99.2, 70.8, 56.8, 56.6, 56.8, 85, 109.1,
];
const COLS_D1 = [121, 121.6, 122, 120.3, 121.9, 121.7];
const COLS_D2 = [83, 74.4, 57.6, 92.3, 92, 109.9, 92.1, 108.1];
const COLS_D2_LFP = [79.1, 79.6, 55.5, 95.4, 87.5, 111.2, 91.5, 107.4];
const COLS_D3 = [106.6, 71, 70.9, 70.8, 92, 93, 92, 108.1];
const COLS_D4 = [423.5, 283];
// D.5: the template's PS/MOOE/CO columns are ~20 pt wide, too narrow for an amount, so
// they are widened and the narrative columns take what is left of the page.
const COLS_D5 = [
  66, 44, 44, 44, 50, 44, 44, 44, 50, 44, 44, 44, 50, 58, 52, 52, 51,
];
const COLS_D6 = [81.5, 82, 57.5, 100.5, 91.5, 116.5, 95.5, 113];
// Where each Annex D table starts, relative to the content's left edge.
const OFFSET_D1 = 14.5;
const OFFSET_D2 = 9.5;
const OFFSET_D2_LFP = 7;
const OFFSET_D3 = 14.2;
const OFFSET_D4 = 14.5;
const OFFSET_D6 = 7.5;

// ---------------------------------------------------------------------------------------------
// Value formatting.
// ---------------------------------------------------------------------------------------------

const SHORT_DAY = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** 'YYYY-MM-DD' -> "Jan 15, 2026". Formatted in UTC so the day cannot shift. */
function day(value: Day): string {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? String(value) : SHORT_DAY.format(date);
}

/** "1500000.5" -> "1,500,000.50". Grouped on the string so no digit is lost. */
function amount(value: Amount): string {
  const fixed = sumAmounts([value]);
  if (fixed === null) return '';
  const [whole, fraction] = fixed.split('.');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

function percent(value: Amount): string {
  const fixed = sumAmounts([value]);
  return fixed === null ? '' : `${fixed}%`;
}

/** An amount for a very narrow cell: it may wrap after a thousands comma, nowhere else. */
function breakable(value: string): string {
  return text(value).replace(/,/g, ',<wbr>');
}

/** A status rate with the date it refers to under it. */
function statusCell(rate: Amount, asOf: Day): string {
  const value = percent(rate);
  if (!value) return '';
  return `${value}${asOf ? `<div class="sub">as of ${text(day(asOf))}</div>` : ''}`;
}

/** A revised value with its Variation Order number under it. */
function revisedCell(value: string, voNo?: string | null): string {
  return `${text(value)}${voNo ? `<div class="sub">${text(voNo)}</div>` : ''}`;
}

// ---------------------------------------------------------------------------------------------
// HTML building blocks.
// ---------------------------------------------------------------------------------------------

function colgroup(widths: number[]): string {
  return `<colgroup>${widths.map((w) => `<col style="width:${w}pt">`).join('')}</colgroup>`;
}

const sum = (widths: number[]) => widths.reduce((total, w) => total + w, 0);

function padRows<T>(rows: T[]): (T | null)[] {
  return [...rows, ...Array<null>(PAD_ROWS).fill(null)];
}

function padRow(columns: number): string {
  return `<tr class="pad">${'<td></td>'.repeat(columns)}</tr>`;
}

function annexTitle(title: string): string {
  return `<h1 class="annex-title">${title}</h1>`;
}

/** The dark "Summary of ... for F.Y. ____" band with its instruction. */
function summaryBand(
  title: string,
  fiscalYear: number,
  instruction: string,
  width: number,
): string {
  return `<div class="summary-band" style="width:${width}pt">
    <div class="title">${title} for F.Y. <span class="fy">${text(fiscalYear)}</span></div>
    <div class="instruction">${instruction}</div>
  </div>`;
}

/** Fiscal years present in the rows, oldest first; the report's year when there are none. */
function fiscalYears(
  rows: { fiscal_year: number }[],
  fallback: number,
): number[] {
  const years = [...new Set(rows.map((row) => row.fiscal_year))].sort(
    (a, b) => a - b,
  );
  return years.length > 0 ? years : [fallback];
}

const PROJECT_INSTRUCTION =
  'Instruction: Please list all projects implemented, managed, or supervised by your office, including ongoing and completed projects within the reporting period, as well as projects carried over from the previous year that remained ongoing or were completed during the current reporting period.';
const PHYSICAL_INSTRUCTION =
  'Instruction: Please list all projects implemented, managed, or supervised by your office/unit/college/faculty. Include both ongoing and completed projects within the reporting period.';

// ---------------------------------------------------------------------------------------------
// Annex A.
// ---------------------------------------------------------------------------------------------

const A_HEADINGS = `
  <tr class="headings">
    <th rowspan="2">No.</th><th rowspan="2">Project title</th><th rowspan="2">Total cost</th>
    <th rowspan="2">Funding Source</th><th rowspan="2">Project Proponent</th>
    <th rowspan="2">Date Started</th><th rowspan="2">Target Date of Completion</th>
    <th colspan="2" class="split">Status<div class="hint">Please specify the date corresponding to the reported accomplishment rate.</div></th>
    <th rowspan="2">Major Accomplishments</th><th rowspan="2">Remarks</th>
    <th rowspan="2">Link to MOVs/photo documentation</th>
  </tr>
  <tr class="headings sub-headings"><th>Target</th><th>Actual</th></tr>`;

function rdieRows(rows: AnnexRdieProject[]): string {
  return padRows(rows)
    .map((p, index) =>
      p
        ? `<tr>
            <td class="no">${index + 1}</td>
            <td>${text(p.title)}</td>
            <td class="num">${text(amount(p.total_cost))}</td>
            <td>${text(p.funding_source)}</td>
            <td>${text(p.proponent)}</td>
            <td>${text(day(p.date_started))}</td>
            <td>${text(day(p.target_completion))}</td>
            <td class="center">${statusCell(p.status_target_pct, p.status_as_of)}</td>
            <td class="center">${statusCell(p.status_actual_pct, p.status_as_of)}</td>
            <td>${text(p.major_accomplishments)}</td>
            <td>${text(p.remarks)}</td>
            <td class="link">${text(p.mov_link)}</td>
          </tr>`
        : padRow(COLS_A.length),
    )
    .join('');
}

function annexA(report: AnnexReport): string {
  const sheets: string[] = [];
  const categories: [RdieCategory, string][] = [
    [RdieCategory.RESEARCH, 'Summary of Research Projects'],
    [RdieCategory.EXTENSION, 'Summary of Extension Projects'],
  ];

  for (const [category, summary] of categories) {
    const inCategory = report.rdie_projects.filter(
      (p) => p.category === category,
    );
    for (const year of fiscalYears(
      inCategory,
      report.basic_information.fiscal_year,
    )) {
      const ofYear = inCategory.filter((p) => p.fiscal_year === year);
      const local = ofYear.filter(
        (p) => p.funding_type === UprFundingType.LOCAL,
      );
      const external = ofYear.filter(
        (p) => p.funding_type === UprFundingType.EXTERNAL,
      );

      sheets.push(`<section class="sheet">
        ${sheets.length === 0 ? annexTitle('ANNEX A: STATUS OF RESEARCH AND DEVELOPMENT, INNOVATION AND EXTENSION PROJECTS') : ''}
        ${summaryBand(summary, year, PROJECT_INSTRUCTION, CONTENT_WIDTH)}
        <table class="grid rows">
          ${colgroup(COLS_A)}
          <thead>
            <tr><th colspan="${COLS_A.length}" class="band light">Locally Funded Projects</th></tr>
            ${A_HEADINGS}
          </thead>
          <tbody>${rdieRows(local)}</tbody>
        </table>
      </section>`);

      sheets.push(`<section class="sheet">
        <table class="grid rows">
          ${colgroup(COLS_A)}
          <thead>
            <tr><th colspan="${COLS_A.length}" class="band light">Externally Funded Projects</th></tr>
          </thead>
          <tbody>${rdieRows(external)}</tbody>
        </table>
      </section>`);
    }
  }
  return sheets.join('');
}

// ---------------------------------------------------------------------------------------------
// Annex B and C.
// ---------------------------------------------------------------------------------------------

function physicalHeadings(annex: UprPhysicalAnnex): string {
  const contractor = `<th rowspan="2">Contractor<div class="hint">If no contractor is involved, please specify the implementing office/unit</div></th>`;
  const last =
    annex === UprPhysicalAnnex.INFRASTRUCTURE
      ? '<th rowspan="2">Remarks</th>'
      : '<th rowspan="2">Details of Repair/ Maintenance/ Fabrication</th>';
  return `
    <tr class="headings">
      <th rowspan="2">No.</th><th rowspan="2">Project title</th>
      <th colspan="2" class="split">Total Contract /Project Cost<div class="hint">Please specify the Variation Order No. below the revised project cost</div></th>
      <th rowspan="2">Date Started</th>
      ${contractor}
      <th colspan="2" class="split">Target Date of Completion<div class="hint">Please specify the Variation Order No. below the revised contract duration</div></th>
      <th colspan="2" class="split">Status<div class="hint">Please specify the date corresponding to the reported accomplishment rate.</div></th>
      ${last}
      <th rowspan="2">Link to MOVs/photo documentation</th>
    </tr>
    <tr class="headings sub-headings">
      <th>Original</th><th>Revised</th><th>Original</th><th>Revised</th><th>Target</th><th>Actual</th>
    </tr>`;
}

function physicalRows(rows: AnnexPhysicalProject[], columns: number): string {
  return padRows(rows)
    .map((p, index) =>
      p
        ? `<tr>
            <td class="no">${index + 1}</td>
            <td>${text(p.title)}</td>
            <td class="num">${text(amount(p.original_cost))}</td>
            <td class="num">${revisedCell(amount(p.revised_cost), p.revised_cost_vo_no)}</td>
            <td>${text(day(p.date_started))}</td>
            <td>${text(p.contractor)}</td>
            <td>${text(day(p.original_completion))}</td>
            <td>${revisedCell(day(p.revised_completion), p.revised_completion_vo_no)}</td>
            <td class="center">${statusCell(p.status_target_pct, p.status_as_of)}</td>
            <td class="center">${statusCell(p.status_actual_pct, p.status_as_of)}</td>
            <td>${text(p.annex === UprPhysicalAnnex.REPAIR ? p.details : p.remarks)}</td>
            <td class="link">${text(p.mov_link)}</td>
          </tr>`
        : padRow(columns),
    )
    .join('');
}

function annexB(report: AnnexReport): string {
  const infra = report.physical_projects.filter(
    (p) => p.annex === UprPhysicalAnnex.INFRASTRUCTURE,
  );
  const headings = physicalHeadings(UprPhysicalAnnex.INFRASTRUCTURE);

  return fiscalYears(infra, report.basic_information.fiscal_year)
    .map((year, index) => {
      const ofYear = infra.filter((p) => p.fiscal_year === year);
      const local = ofYear.filter(
        (p) => p.funding_type === UprFundingType.LOCAL,
      );
      const external = ofYear.filter(
        (p) => p.funding_type === UprFundingType.EXTERNAL,
      );
      return `<section class="sheet">
          ${index === 0 ? annexTitle('ANNEX B: STATUS OF INFRASTRUCTURE PROJECTS') : ''}
          ${summaryBand('Summary of Infrastructure Projects', year, PHYSICAL_INSTRUCTION, CONTENT_WIDTH)}
          <table class="grid rows">
            ${colgroup(COLS_B)}
            <thead>
              <tr><th colspan="${COLS_B.length}" class="band light">Locally Funded Projects</th></tr>
              ${headings}
            </thead>
            <tbody>${physicalRows(local, COLS_B.length)}</tbody>
          </table>
        </section>
        <section class="sheet">
          <table class="grid rows">
            ${colgroup(COLS_B)}
            <thead>
              <tr><th colspan="${COLS_B.length}" class="band light">Externally Funded Projects</th></tr>
            </thead>
            <tbody>${physicalRows(external, COLS_B.length)}</tbody>
          </table>
        </section>`;
    })
    .join('');
}

function annexC(report: AnnexReport): string {
  const repairs = report.physical_projects.filter(
    (p) => p.annex === UprPhysicalAnnex.REPAIR,
  );
  const headings = physicalHeadings(UprPhysicalAnnex.REPAIR);

  return fiscalYears(repairs, report.basic_information.fiscal_year)
    .map(
      (year, index) => `<section class="sheet">
        ${index === 0 ? annexTitle('ANNEX C: STATUS OF REPAIR, MAINTENANCE, AND FABRICATION PROJECTS') : ''}
        ${summaryBand('Summary of Repair, Maintenance, and Fabrication Projects', year, PHYSICAL_INSTRUCTION, CONTENT_WIDTH)}
        <table class="grid rows">
          ${colgroup(COLS_C)}
          <thead>${headings}</thead>
          <tbody>${physicalRows(
            repairs.filter((p) => p.fiscal_year === year),
            COLS_C.length,
          )}</tbody>
        </table>
      </section>`,
    )
    .join('');
}

// ---------------------------------------------------------------------------------------------
// Annex D.
// ---------------------------------------------------------------------------------------------

function sectionLabel(label: string, offset: number): string {
  return `<div class="d-label" style="margin-left:${offset}pt">${label}</div>`;
}

function placed(widths: number[], offset: number): string {
  return `style="width:${sum(widths)}pt;margin-left:${offset}pt"`;
}

/** D.1: the fixed fund x expense class grid, with computed rates and grand totals. */
function annexD1(report: AnnexReport): string {
  const classes: [UprExpenseClass, string][] = [
    [UprExpenseClass.PS, 'PS'],
    [UprExpenseClass.MOOE, 'MOOE'],
    [UprExpenseClass.CO, 'Capital Outlay'],
  ];
  const funds: [UprFund, string][] = [
    [UprFund.RAF, 'Regular Agency Funds (RAF)'],
    [UprFund.IGF, 'Internally Generated Funds (IGF)'],
    [UprFund.BRF, 'Business Related Funds (BRF)'],
  ];
  const line = (label: string, a: Amount, o: Amount, d: Amount) => `<tr>
      <td>${label}</td>
      <td class="num">${text(amount(a))}</td>
      <td class="num">${text(amount(o))}</td>
      <td class="num">${text(percent(percentOf(o, a)))}</td>
      <td class="num">${text(amount(d))}</td>
      <td class="num">${text(percent(percentOf(d, o)))}</td>
    </tr>`;

  const body = funds
    .map(([fund, title]) => {
      const cells = classes.map(([cls]) =>
        report.financial_summaries.find(
          (s) => s.fund === fund && s.expense_class === cls,
        ),
      );
      const rows = classes
        .map(([, label], i) =>
          line(
            label,
            cells[i]?.allocation,
            cells[i]?.obligation,
            cells[i]?.disbursement,
          ),
        )
        .join('');
      const total = line(
        'Grand Total',
        sumAmounts(cells.map((c) => c?.allocation)),
        sumAmounts(cells.map((c) => c?.obligation)),
        sumAmounts(cells.map((c) => c?.disbursement)),
      );
      return `<tr><th colspan="6" class="band light left">${title}</th></tr>${rows}${total}`;
    })
    .join('');

  return `<section class="sheet">
    ${annexTitle('ANNEX D. FINANCIAL STATUS')}
    ${sectionLabel('D.1. Summary of Obligations and Disbursements', OFFSET_D1)}
    <table class="grid fixed d1" ${placed(COLS_D1, OFFSET_D1)}>
      ${colgroup(COLS_D1)}
      <tr class="headings">
        <th></th><th>Allocation</th><th>Obligation</th><th>Budget Utilization Rate (BUR)</th>
        <th>Disbursement</th><th>Disbursement Rate</th>
      </tr>
      ${body}
    </table>
  </section>`;
}

/** One D.2 / D.3 / D.6 table: named rows, empty rows to the page bottom, then TOTAL. */
function utilizationTable(
  rows: AnnexFundUtilization[],
  widths: number[],
  offset: number,
  firstHeading: string,
  band?: string,
): string {
  const figures = (a: Amount, t: Amount, o: Amount, d: Amount) => `
    <td class="num">${text(amount(a))}</td>
    <td class="num">${text(amount(t))}</td>
    <td class="num">${text(amount(o))}</td>
    <td class="num">${text(percent(percentOf(o, t)))}</td>
    <td class="num">${text(percent(percentOf(o, a)))}</td>
    <td class="num">${text(amount(d))}</td>
    <td class="num">${text(percent(percentOf(d, o)))}</td>`;

  const body = padRows(rows)
    .map((r) =>
      r
        ? `<tr><td>${text(r.name)}</td>${figures(r.allotment, r.target, r.obligation, r.disbursement)}</tr>`
        : padRow(widths.length),
    )
    .join('');
  const total = `<tr class="total"><td class="center">TOTAL</td>${figures(
    sumAmounts(rows.map((r) => r.allotment)),
    sumAmounts(rows.map((r) => r.target)),
    sumAmounts(rows.map((r) => r.obligation)),
    sumAmounts(rows.map((r) => r.disbursement)),
  )}</tr>`;

  return `<table class="grid rows util" ${placed(widths, offset)}>
    ${colgroup(widths)}
    <thead>
      ${band ? `<tr><th colspan="${widths.length}" class="band dark">${band}</th></tr>` : ''}
      <tr class="headings">
        <th>${firstHeading}</th><th>Allotment</th><th>Target</th><th>Obligation</th>
        <th>% Utilizations per Target</th><th>% Utilizations per Approved Budget</th>
        <th>Disbursement</th><th>Disbursement Rate</th>
      </tr>
    </thead>
    <tbody>${body}${total}</tbody>
  </table>`;
}

function annexD2toD4(report: AnnexReport): string {
  const of = (section: UprFundUtilizationSection) =>
    report.fund_utilizations.filter((r) => r.section === section);
  const brf = of(UprFundUtilizationSection.BRF)[0];

  const d4Line = (label: string, value: string, bold = false) =>
    `<tr><td class="${bold ? 'bold' : ''}">${label}</td><td class="num">${text(value)}</td></tr>`;

  return `
    <section class="sheet">
      ${sectionLabel('D.2. Regular Agency Funds (RAF)', OFFSET_D2)}
      ${utilizationTable(of(UprFundUtilizationSection.RAF_PROGRAM), COLS_D2, OFFSET_D2, 'Operations/ Programs', 'PROGRAMS')}
    </section>
    <section class="sheet">
      ${utilizationTable(of(UprFundUtilizationSection.LFP), COLS_D2_LFP, OFFSET_D2_LFP, 'Name of LFPs', 'LOCALLY FUNDED PROJECTS (LFPs)')}
    </section>
    <section class="sheet">
      ${sectionLabel('D.3. Internally Generated Funds (IGF)', OFFSET_D3)}
      ${utilizationTable(of(UprFundUtilizationSection.IGF_PROGRAM), COLS_D3, OFFSET_D3, 'Program')}
    </section>
    <section class="sheet">
      ${sectionLabel('D.4. Business Related Funds (BRF)', OFFSET_D4)}
      <table class="grid fixed d4" ${placed(COLS_D4, OFFSET_D4)}>
        ${colgroup(COLS_D4)}
        <tr class="headings left"><th>For Programs</th><th class="center">Amount</th></tr>
        ${d4Line('Approved Budget', amount(brf?.allotment))}
        ${d4Line('Target', amount(brf?.target))}
        ${d4Line('Obligation', amount(brf?.obligation))}
        ${d4Line('Disbursement', amount(brf?.disbursement))}
        ${d4Line('% Utilizations per Target', percent(percentOf(brf?.obligation, brf?.target)), true)}
        ${d4Line('% Utilizations per Approved Budget', percent(percentOf(brf?.obligation, brf?.allotment)), true)}
        ${d4Line('% of Disbursement', percent(percentOf(brf?.disbursement, brf?.obligation)), true)}
      </table>
    </section>`;
}

/** D.5: Current then Continuing Appropriations, each with a spanning label cell. */
function annexD5(report: AnnexReport): string {
  const groups: [UprAppropriationType, string, number][] = [
    [UprAppropriationType.CURRENT, 'Current Appropriations', 4],
    [UprAppropriationType.CONTINUING, 'Continuing Appropriations', 3],
  ];
  const trio = (ps: Amount, mooe: Amount, co: Amount) => `
    <td class="num tiny">${breakable(amount(ps))}</td>
    <td class="num tiny">${breakable(amount(mooe))}</td>
    <td class="num tiny">${breakable(amount(co))}</td>
    <td class="num tiny">${breakable(amount(sumAmounts([ps, mooe, co])))}</td>`;

  const body = groups
    .map(([type, label, minimum]) => {
      const rows = report.catch_up_plans.filter(
        (r) => r.appropriation_type === type,
      );
      const count = Math.max(rows.length, minimum);
      return Array.from({ length: count }, (_, i) => {
        const r = rows[i];
        const cells = r
          ? `${trio(r.appropriation_ps, r.appropriation_mooe, r.appropriation_co)}
             ${trio(r.allotment_ps, r.allotment_mooe, r.allotment_co)}
             ${trio(r.unreleased_ps, r.unreleased_mooe, r.unreleased_co)}
             <td>${text(r.reasons_underspending)}</td>
             <td>${text(r.catch_up_plans)}</td>
             <td>${text(r.facilitating_factors)}</td>
             <td>${text(r.ways_forward)}</td>`
          : '<td></td>'.repeat(16);
        const head =
          i === 0
            ? `<td rowspan="${count}" class="particulars">${label}</td>`
            : '';
        return `<tr class="d5-row">${head}${cells}</tr>`;
      }).join('');
    })
    .join('');

  const fy = report.catch_up_plans.find(
    (r) => r.appropriation_type === UprAppropriationType.CURRENT,
  )?.fiscal_year;
  const vertical = (label: string) =>
    `<th class="vertical"><span>${label}</span></th>`;
  const trioHead = `${vertical('PS')}${vertical('MOOE')}${vertical('CO')}<th class="total-head">TOTAL</th>`;

  return `<section class="sheet">
    ${sectionLabel('D.5. Catch-up Plan for Financial, Reasons for Underspending, Facilitating Factors, and Ways Forward', OFFSET_D1)}
    <table class="grid fixed d5" style="width:${sum(COLS_D5)}pt">
      ${colgroup(COLS_D5)}
      <tr class="d5-head">
        <th rowspan="2" class="dark">Particulars</th>
        <th colspan="4" class="dark">FY <span class="fy">${fy ? text(fy) : '202__'}</span><br>Appropriations</th>
        <th colspan="4" class="dark">Allotment</th>
        <th colspan="4" class="dark">Unreleased</th>
        <th class="dark">Reason(s) for underspending</th>
        <th class="dark">Catch Up Plans</th>
        <th class="dark">Facilitating factors</th>
        <th class="dark">Ways Forward</th>
      </tr>
      <tr class="d5-sub">${trioHead}${trioHead}${trioHead}<th colspan="4"></th></tr>
      ${body}
    </table>
  </section>`;
}

function annexD6(report: AnnexReport): string {
  return `<section class="sheet">
    ${sectionLabel('D.6. Externally Funded Projects', OFFSET_D6)}
    ${utilizationTable(
      report.fund_utilizations.filter(
        (r) => r.section === UprFundUtilizationSection.EFP,
      ),
      COLS_D6,
      OFFSET_D6,
      'Name of Project',
    )}
  </section>`;
}

// ---------------------------------------------------------------------------------------------
// Document.
// ---------------------------------------------------------------------------------------------

function styles(font: string): string {
  return `
    @font-face { font-family: 'Arimo'; src: url(${font}) format('truetype'); }
    @page { size: ${PAGE_WIDTH}pt ${PAGE_HEIGHT}pt; margin: ${MARGIN_TOP}pt ${MARGIN_RIGHT}pt ${MARGIN_BOTTOM}pt ${MARGIN_LEFT}pt; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      width: ${CONTENT_WIDTH}pt;
      font-family: Arial, 'Liberation Sans', Arimo, Helvetica, sans-serif;
      font-size: 8pt;
      line-height: 1.2;
      color: #000;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { break-before: page; }
    .sheet:first-child { break-before: auto; }

    .annex-title {
      margin: 0 0 12pt;
      font-size: 10pt;
      font-weight: bold;
      text-align: center;
    }
    .d-label { font-size: 9.5pt; font-weight: bold; margin-bottom: 12pt; }

    .summary-band {
      background: #a6a6a6;
      border: 0.75pt solid #000;
      padding: 2pt 4pt 2pt;
      break-inside: avoid;
      break-after: avoid;
    }
    .summary-band .title { font-size: 10pt; font-weight: bold; }
    .summary-band .instruction { font-size: 7.5pt; font-style: italic; margin-top: 1pt; }
    .summary-band + table.grid { margin-top: -0.75pt; }
    .fy { display: inline-block; min-width: 36pt; border-bottom: 0.9pt solid #000; text-align: center; }

    table.grid { width: ${CONTENT_WIDTH}pt; border-collapse: collapse; table-layout: fixed; }
    table.grid th, table.grid td {
      border: 0.75pt solid #000;
      padding: 2pt 3pt;
      vertical-align: top;
      text-align: left;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    table.grid th { font-weight: bold; }
    .band { text-align: left !important; font-size: 9pt; padding: 1.5pt 4pt !important; }
    .band.light { background: #d9d9d9; }
    .band.dark { background: #a6a6a6; text-align: center !important; }
    .left { text-align: left !important; }
    .center { text-align: center !important; }
    .bold { font-weight: bold; }

    tr.headings th {
      background: #d9d9d9;
      text-align: center;
      vertical-align: middle;
      font-size: 9pt;
      line-height: 1.1;
    }
    tr.headings.left th { text-align: left; }
    tr.sub-headings th { font-size: 9pt; padding: 1pt 2pt; }
    .hint { font-weight: normal; font-style: italic; font-size: 7pt; }

    table.rows thead { display: table-header-group; }
    table.rows tbody td { height: ${ROW_HEIGHT}pt; }
    table.rows tr { break-inside: avoid; }
    table.grid td.no { text-align: center; vertical-align: middle; }
    table.grid td.num { text-align: right; }
    table.grid td.link { font-size: 7pt; }
    .sub { font-size: 6.5pt; font-style: italic; margin-top: 1pt; }
    tr.total td { background: #d9d9d9; font-weight: bold; font-size: 7.5pt; }

    table.util tbody td { height: 22pt; }
    table.fixed td, table.fixed th { height: 19pt; font-size: 9pt; vertical-align: middle; }
    table.d1 tr.headings th { height: 23pt; font-size: 9.5pt; }
    table.d1 .band { font-size: 9.5pt; height: 19pt; vertical-align: middle; }
    table.d4 td { height: 22pt; vertical-align: top; }

    table.d5 th.dark { background: #a6a6a6; font-size: 7.5pt; overflow-wrap: normal; text-align: center; vertical-align: middle; }
    table.d5 tr.d5-head th { height: 40pt; }
    table.d5 tr.d5-sub th { background: #d9d9d9; height: 42pt; font-size: 8pt; }
    table.d5 th.vertical { padding: 2pt 0; vertical-align: top; }
    table.d5 th.vertical span { writing-mode: vertical-rl; display: inline-block; font-weight: normal; }
    table.d5 th.total-head { font-weight: normal; vertical-align: top; }
    table.d5 td { font-size: 7.5pt; vertical-align: top; height: 25pt; }
    /* Amounts wrap only after a thousands comma (see breakable), never inside a group. */
    table.d5 td.tiny { font-size: 6.5pt; padding: 2pt 1.5pt; white-space: normal; overflow-wrap: normal; }
    table.d5 td.particulars { vertical-align: middle; font-size: 8.5pt; }
  `;
}

function buildHtml(report: AnnexReport, font: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>UPR Quarterly Report Annexes</title>
<style>${styles(font)}</style>
</head>
<body data-content-height="${CONTENT_HEIGHT}">
  ${annexA(report)}
  ${annexB(report)}
  ${annexC(report)}
  ${annexD1(report)}
  ${annexD2toD4(report)}
  ${annexD5(report)}
  ${annexD6(report)}
</body>
</html>`;
}

/** One slice of the header image, drawn as a cropped background. */
function headerSlice(
  header: string,
  slice: { x: number; y: number; width: number; height: number },
  position: string,
): string {
  const s = HEADER_SCALE;
  return `<div style="position:absolute;${position};width:${slice.width * s}pt;height:${slice.height * s}pt;background-image:url(${header});background-repeat:no-repeat;background-size:${HEADER_IMAGE.width * s}pt ${HEADER_IMAGE.height * s}pt;background-position:-${slice.x * s}pt -${slice.y * s}pt;"></div>`;
}

/** The official header split across the top margin: CSU block left, logos right. */
function headerTemplate(header: string): string {
  return `<div style="position:absolute;top:0;left:0;width:${PAGE_WIDTH}pt;height:${MARGIN_TOP}pt;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
    ${headerSlice(header, HEADER_LEFT_SLICE, `top:${HEADER_LEFT_AT.top}pt;left:${HEADER_LEFT_AT.left}pt`)}
    ${headerSlice(header, HEADER_RIGHT_SLICE, `top:${HEADER_RIGHT_AT.top}pt;right:${HEADER_RIGHT_AT.right}pt`)}
  </div>`;
}

/** "Page X of N" at the bottom right, where the template prints it. */
function footerTemplate(): string {
  return `<div style="position:absolute;left:0;bottom:0;width:${PAGE_WIDTH}pt;height:${MARGIN_BOTTOM}pt;margin:0;padding:0;font-family:Arial,'Liberation Sans',sans-serif;font-size:8pt;color:#000;">
    <div style="position:absolute;top:15pt;right:68pt;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
  </div>`;
}

/**
 * Lays the tables out the way the template is filled. Runs in the page, so it must not use
 * anything from this module's scope.
 *
 * A table whose data fits on its first page keeps as many empty rows as fill that page,
 * with any TOTAL row still on it; a table whose data runs onto further pages loses all its
 * empty rows. Page breaks are worked out from the laid-out heights: every sheet starts a
 * new page, rows never split, and a table's thead repeats on each page it continues on.
 */
function prepareForPrint(): void {
  const px = 96 / 72;
  const pageHeight = Number(document.body.dataset.contentHeight) * px - 2 * px;
  const heightOf = (el: Element | null | undefined) =>
    el ? el.getBoundingClientRect().height : 0;
  const blockHeight = (el: Element) => {
    const style = getComputedStyle(el);
    return (
      heightOf(el) +
      parseFloat(style.marginTop || '0') +
      parseFloat(style.marginBottom || '0')
    );
  };

  /** The page index of every table row in a sheet. */
  const paginate = (sheet: Element) => {
    const pages = new Map<Element, number>();
    let page = 0;
    let y = 0;
    for (const child of Array.from(sheet.children)) {
      if (child.matches('table.rows')) {
        const headHeight = heightOf(child.querySelector('thead'));
        const rows = Array.from(child.querySelectorAll('tbody > tr'));
        if (y > 0 && y + headHeight + heightOf(rows[0]) > pageHeight) {
          page += 1;
          y = 0;
        }
        y += headHeight;
        for (const row of rows) {
          const rowHeight = heightOf(row);
          if (y + rowHeight > pageHeight && y > headHeight) {
            page += 1;
            y = headHeight;
          }
          y += rowHeight;
          pages.set(row, page);
        }
        continue;
      }
      const h = blockHeight(child);
      if (y > 0 && y + h > pageHeight) {
        page += 1;
        y = 0;
      }
      y += h;
    }
    return pages;
  };

  document.querySelectorAll('.sheet').forEach((sheet) => {
    sheet.querySelectorAll('table.rows').forEach((table) => {
      const allRows = () => Array.from(table.querySelectorAll('tbody > tr'));
      const pads = () =>
        allRows().filter((row) => row.classList.contains('pad'));

      let pages = paginate(sheet);
      const rows = allRows();
      const firstPage = pages.get(rows[0]) ?? 0;
      const data = rows.filter(
        (row) =>
          !row.classList.contains('pad') && !row.classList.contains('total'),
      );
      const dataLastPage = data.length
        ? (pages.get(data[data.length - 1]) ?? 0)
        : firstPage;

      if (dataLastPage !== firstPage) {
        pads().forEach((row) => row.remove());
        return;
      }
      // Drop empty rows from the end until the table's last row is back on its first page.
      let remaining = pads();
      while (remaining.length > 0) {
        const last = allRows()[allRows().length - 1];
        if ((pages.get(last) ?? 0) <= firstPage) break;
        remaining[remaining.length - 1].remove();
        pages = paginate(sheet);
        remaining = pads();
      }
    });
  });
}

export async function renderAnnexPdfReport(
  report: AnnexReport,
): Promise<StreamableFile> {
  const { header, font } = await loadAssets();

  const bytes = await htmlToPdf(buildHtml(report, font), {
    beforePrint: prepareForPrint,
    pdf: {
      width: `${PAGE_WIDTH}pt`,
      height: `${PAGE_HEIGHT}pt`,
      margin: {
        top: `${MARGIN_TOP}pt`,
        right: `${MARGIN_RIGHT}pt`,
        bottom: `${MARGIN_BOTTOM}pt`,
        left: `${MARGIN_LEFT}pt`,
      },
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: headerTemplate(header),
      footerTemplate: footerTemplate(),
    },
  });

  const basic = report.basic_information;
  const filename = `upr-report-annexes-${basic.fiscal_year}-Q${basic.quarter}.pdf`;
  return new StreamableFile(Buffer.from(bytes), {
    type: 'application/pdf',
    disposition: `attachment; filename="${filename}"`,
  });
}
