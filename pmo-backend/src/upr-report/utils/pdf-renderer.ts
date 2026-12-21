import { ChallengeOpportunityType } from '../enums';
import { readFile } from 'node:fs/promises';
import { getFontPath, getHeaderImagePath } from '../helper';
import { StreamableFile } from '@nestjs/common';
import { htmlToPdf } from './pdf-browser';

/*
 * The M&E quarterly report, printed by headless Chromium from HTML.
 *
 * The page reproduces src/me-pdf/template/me_quarterly_report_fillable.pdf: the same 8.5 x 13 in
 * page, the same column widths, row heights, greys and section order, all in points measured off
 * that template. Unlike the AcroForm it replaces, rows grow with their text and a table that
 * runs past the page continues on the next one with its column headings repeated, so nothing
 * is shrunk to fit or dropped. A section whose data fits on one page is filled to the bottom
 * of that page with empty rows, so a short report looks like the printed form.
 *
 * The input is described by what the form prints rather than by the entity classes, so the
 * stored entities satisfy it as they are, and any other caller only has to supply the fields
 * that are printed.
 */

export interface ReportBasicInformation {
  office_name: string;
  fiscal_year: number;
  quarter: number;
  unit_office_profile: string;
  quality_objective: string;
  status?: string;
  /** The preparer; the creator is the fallback if the preparer's name is not loaded. */
  prepared_by?: { firstName?: string; lastName?: string } | null;
  approved_by?: { firstName?: string; lastName?: string } | null;
  created_by?: { firstName?: string; lastName?: string } | null;
  created_at?: Date;
  updated_at?: Date | null;
}

export interface ReportInitiative {
  title: string;
  description: string;
  date_conducted?: Date;
  drive_link?: string | null;
  attachment?: { original_filename?: string } | null;
}

export interface ReportBestPractice {
  description: string;
}

export interface ReportChallengeOpportunity {
  item_type: ChallengeOpportunityType;
  description: string;
}

export interface ReportFutureGoal {
  initiative: string;
  target_date_of_completion?: string | null;
  outcomes?: string[];
}

/**
 * One report as the PDF needs it: the header row plus each repeating section, already ordered
 * the way it should appear on the form.
 */
export interface Report {
  basic_information: ReportBasicInformation;
  initiatives: ReportInitiative[];
  best_practices: ReportBestPractice[];
  challenge_opportunities: ReportChallengeOpportunity[];
  future_goals: ReportFutureGoal[];
}

// ---------------------------------------------------------------------------------------------
// Page geometry, in points (1/72 in), measured off the template.
// ---------------------------------------------------------------------------------------------

const PAGE_WIDTH = 612; // 8.5 in
const PAGE_HEIGHT = 936; // 13 in, long bond
// The template's tables run from x = 31.5 to x = 581.5.
const MARGIN_X = 31;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 550

// The official header is drawn across the content width, in the top margin of every page.
const HEADER_TOP = 16;
const HEADER_IMAGE_ASPECT = 653 / 120; // pixel size of CSU_PMO_Official_Header.png
const HEADER_HEIGHT = CONTENT_WIDTH / HEADER_IMAGE_ASPECT;
const MARGIN_TOP = Math.ceil(HEADER_TOP + HEADER_HEIGHT + 11);
const MARGIN_BOTTOM = 50;
// The printable height of one page; the profile and quality-objective boxes stretch to fill it.
const CONTENT_HEIGHT = PAGE_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM;

// Template rows: 42.5 pt apart (alternating 42 and 43).
const ROW_HEIGHT = 42.5;

// Empty rows rendered after each table's data: more than an empty page can hold, so that
// prepareForPrint can keep just the ones that fill the table's page and drop the rest.
const PAD_ROWS = Math.ceil(CONTENT_HEIGHT / ROW_HEIGHT) + 1;

// ---------------------------------------------------------------------------------------------
// Text helpers.
// ---------------------------------------------------------------------------------------------

/** The date style the printed form uses — "July 15, 2026". */
const REPORT_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

// For date-only columns ('YYYY-MM-DD'). Parsed and formatted in UTC so the day cannot shift
// with the server's timezone.
const REPORT_DAY = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatDate(value?: Date | null): string {
  return value ? REPORT_DATE.format(value) : '';
}

function formatDay(value?: string | null): string {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : REPORT_DAY.format(date);
}

// A line that starts a list item keeps its own line when a paragraph is reflowed: "- item",
// "\u2022 item", "1. item", "a) item".
const LIST_ITEM = /^(?:[-*\u2022\u25aa\u25e6]|\d+[.)]|[a-zA-Z][.)])\s+/;

/**
 * Turns hard line breaks inside a paragraph back into running text.
 *
 * Text arrives from a textarea or a paste out of Word or a PDF with a newline at the end of
 * every sentence or visual line. In the narrow textarea that reads as a paragraph, but in the
 * page-wide box each break is kept, so every sentence starts a new line and the right side of
 * the box stays empty. A blank line still separates paragraphs, and list items keep their own
 * line.
 */
function reflowParagraphs(value: string): string {
  return value
    .replace(/\r\n?|\u2028|\u2029/g, '\n')
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .reduce(
          (text, line) =>
            !text ? line : `${text}${LIST_ITEM.test(line) ? '\n' : ' '}${line}`,
          '',
        )
        .replace(/[ \t]{2,}/g, ' '),
    )
    .filter(Boolean)
    .join('\n\n');
}

function fullName(
  user?: { firstName?: string; lastName?: string } | null,
): string {
  if (!user) return '';
  return [user.firstName, user.lastName].filter(Boolean).join(' ');
}

// Invisible characters that survive a copy-paste out of Word or a browser. Written as code
// points because the characters themselves are unreadable in source.
const INVISIBLE = /[\u200b\u200c\u200d\ufeff]/g;
const ODD_SPACES = /[\u00a0\u2007\u202f]/g;

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** A value as HTML text: every character escaped, stray invisible characters taken out. */
export function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  const raw = value instanceof Date ? formatDate(value) : String(value);
  return raw
    .replace(INVISIBLE, '')
    .replace(ODD_SPACES, ' ')
    .replace(/\r\n?|\u2028|\u2029/g, '\n')
    .replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

// ---------------------------------------------------------------------------------------------
// Assets, read once per process.
// ---------------------------------------------------------------------------------------------

let assetsCache: Promise<{ header: string; font: string }> | null = null;

export function loadAssets(): Promise<{ header: string; font: string }> {
  if (!assetsCache) {
    assetsCache = Promise.all([
      readFile(getHeaderImagePath()),
      readFile(getFontPath()),
    ])
      .then(([header, font]) => ({
        header: `data:image/png;base64,${header.toString('base64')}`,
        font: `data:font/ttf;base64,${font.toString('base64')}`,
      }))
      .catch((error: unknown) => {
        assetsCache = null;
        throw error;
      });
  }
  return assetsCache;
}

// ---------------------------------------------------------------------------------------------
// HTML.
// ---------------------------------------------------------------------------------------------

/** The rows followed by PAD_ROWS empty ones (see prepareForPrint). */
function padRows<T>(rows: T[]): (T | null)[] {
  return [...rows, ...Array<null>(PAD_ROWS).fill(null)];
}

function checkbox(checked: boolean, label: string): string {
  return `<span class="quarter"><span class="box${checked ? ' checked' : ''}"></span>${label}</span>`;
}

function sectionTitle(title: string, instruction?: string): string {
  return `<div class="section-title"><div class="title">${title}</div>${
    instruction ? `<div class="instruction">${instruction}</div>` : ''
  }</div>`;
}

function colgroup(widths: number[]): string {
  return `<colgroup>${widths.map((w) => `<col style="width:${w}pt">`).join('')}</colgroup>`;
}

function basicInformation(report: Report): string {
  const basic = report.basic_information;
  const quarters = [1, 2, 3, 4]
    .map((q) =>
      checkbox(basic.quarter === q, ['1st', '2nd', '3rd', '4th'][q - 1]),
    )
    .join('');

  return `
    <h1 class="report-title">QUARTERLY MONITORING AND EVALUATION</h1>
    <table class="grid basic">
      ${colgroup([112.5, 157, 83.6, 196.9])}
      <tr><td colspan="4" class="section-cell">Section I. Basic Information</td></tr>
      <tr class="quarter-row">
        <th rowspan="2" class="label">Name of Office/<br>Unit/College:</th>
        <td rowspan="2" class="value middle">${text(basic.office_name)}</td>
        <th class="label">Quarter:</th>
        <td class="quarters">${quarters}</td>
      </tr>
      <tr class="fiscal-row">
        <th class="label">Fiscal Year:</th>
        <td class="value middle">${text(basic.fiscal_year)}</td>
      </tr>
      <tr><th colspan="4" class="subhead">Unit/Office Profile</th></tr>
    </table>
    <div class="fill-box" data-fill-page>${text(
      reflowParagraphs(basic.unit_office_profile ?? ''),
    )}</div>`;
}

function qualityObjectives(report: Report): string {
  return `
    <table class="grid">
      <tr><th class="subhead">Quality Objectives</th></tr>
    </table>
    <div class="fill-box" data-fill-page>${text(
      reflowParagraphs(report.basic_information.quality_objective ?? ''),
    )}</div>`;
}

function initiatives(report: Report): string {
  const rows = padRows(report.initiatives)
    .map((item, index) =>
      item
        ? `<tr>
            <td class="no">${index + 1}</td>
            <td>${text(item.title)}</td>
            <td>${text(formatDate(item.date_conducted))}</td>
            <td>${text(item.description)}</td>
            <td class="link">${text(
              // The means of verification is whichever evidence the initiative carries: the
              // uploaded file if there is one, otherwise the link that stands in for it.
              item.attachment?.original_filename ?? item.drive_link ?? '',
            )}</td>
          </tr>`
        : '<tr class="pad"><td></td><td></td><td></td><td></td><td></td></tr>',
    )
    .join('');

  return `
    ${sectionTitle(
      'Section II. Initiatives and Achievements',
      'Instruction: List the highlights of accomplishments of the office/unit/college during the reporting period.',
    )}
    <table class="grid rows">
      ${colgroup([31, 99, 92, 189, 139])}
      <thead><tr>
        <th>No.</th><th>Title of the Activity</th><th>Date Conducted</th>
        <th>Description</th><th>Link to Means of Verification (MOVs)</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function bestPractices(report: Report): string {
  const rows = padRows(report.best_practices)
    .map((item, index) =>
      item
        ? `<tr><td class="no">${index + 1}</td><td>${text(item.description)}</td></tr>`
        : '<tr class="pad"><td></td><td></td></tr>',
    )
    .join('');

  // The template has no column headings here: the rows start right under the section title.
  return `
    ${sectionTitle(
      'Section III. Best Practices',
      'Instruction: Identify notable practices or approaches that contributed to effective implementation or improved outcomes based on the highlights of accomplishments',
    )}
    <table class="grid rows">
      ${colgroup([28, 522])}
      <tbody>${rows}</tbody>
    </table>`;
}

function challengesAndOpportunities(report: Report): string {
  // One table in the entity, two columns on the form, each numbered from 1 on its own.
  const challenges = report.challenge_opportunities.filter(
    (item) => item.item_type === ChallengeOpportunityType.CHALLENGE,
  );
  const opportunities = report.challenge_opportunities.filter(
    (item) => item.item_type === ChallengeOpportunityType.OPPORTUNITY,
  );
  const count = Math.max(challenges.length, opportunities.length) + PAD_ROWS;

  const cells = (
    item: ReportChallengeOpportunity | undefined,
    index: number,
  ) =>
    item
      ? `<td class="no">${index + 1}</td><td>${text(item.description)}</td>`
      : '<td></td><td></td>';

  const rows = Array.from(
    { length: count },
    (_, index) =>
      `<tr${
        index >= Math.max(challenges.length, opportunities.length)
          ? ' class="pad"'
          : ''
      }>${cells(challenges[index], index)}${cells(opportunities[index], index)}</tr>`,
  ).join('');

  return `
    ${sectionTitle(
      'Section IV. Challenges and Opportunities',
      'Instruction: Indicate significant issues encountered and potential areas that may be leveraged for improvement.',
    )}
    <table class="grid rows">
      ${colgroup([28, 241, 28, 253])}
      <thead><tr>
        <th>No.</th><th>Challenges</th><th>No.</th><th>Opportunities</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function futureGoals(report: Report): string {
  const rows = padRows(report.future_goals)
    .map((item, index) =>
      item
        ? `<tr>
            <td class="no">${index + 1}</td>
            <td>${text(item.initiative)}</td>
            <td>${text(formatDay(item.target_date_of_completion))}</td>
            <td>${text((item.outcomes ?? []).join('; '))}</td>
          </tr>`
        : '<tr class="pad"><td></td><td></td><td></td><td></td></tr>',
    )
    .join('');

  return `
    ${sectionTitle(
      'Section V. Future Goals and Initiatives',
      'Instruction: Identify priority activities planned for the succeeding quarters.',
    )}
    <table class="grid rows">
      ${colgroup([31, 173, 128, 218])}
      <thead><tr>
        <th>No.</th><th>Proposed Activity/Initiative</th>
        <th>Target Date of Completion</th><th>Description/Intended Outcomes</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function signatures(report: Report): string {
  const basic = report.basic_information;
  const preparedName =
    fullName(basic.prepared_by) || fullName(basic.created_by);
  // approved_by is the user assigned as approver when the report was created. Their name
  // prints as soon as one is assigned; their designation and date stay blank for now.
  const approvedName = fullName(basic.approved_by);

  // The name sits on the line; under it goes the designation, or the form's caption while
  // there is none.
  const nameCell = (name: string, designation?: string | null) => {
    const below = designation?.trim()
      ? `<div class="designation">${text(designation)}</div>`
      : '<div class="caption">Position/Designation, Office</div>';
    return `<td class="name-cell"><div class="signatory">${text(name)}</div>${below}</td>`;
  };

  // The signature row stays blank for the hand signature.
  return `
    <table class="grid signatures">
      ${colgroup([143, 195, 212])}
      <tr class="sig-head"><th></th><th>Prepared by:</th><th>Reviewed and approved by:</th></tr>
      <tr class="sig-signature"><th>Signature</th><td></td><td></td></tr>
      <tr class="sig-name"><th>Name</th>${nameCell(preparedName, basic.office_name)}${nameCell(approvedName, null)}</tr>
      <tr class="sig-date">
        <th>Date</th>
        <td>${text(formatDate(basic.updated_at ?? basic.created_at))}</td>
        <td></td>
      </tr>
    </table>`;
}

function styles(font: string): string {
  return `
    @font-face { font-family: 'Arimo'; src: url(${font}) format('truetype'); }
    @page { size: ${PAGE_WIDTH}pt ${PAGE_HEIGHT}pt; margin: ${MARGIN_TOP}pt ${MARGIN_X}pt ${MARGIN_BOTTOM}pt; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      width: ${CONTENT_WIDTH}pt;
      /* Arial is what the template was set in; Liberation Sans and Arimo share its metrics. */
      font-family: Arial, 'Liberation Sans', Arimo, Helvetica, sans-serif;
      font-size: 9.5pt;
      line-height: 1.2;
      color: #000;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { break-before: page; }
    .sheet:first-child { break-before: auto; }

    .report-title {
      margin: 0 0 22pt;
      padding-top: 4pt;
      font-size: 10pt;
      font-weight: bold;
      text-align: center;
    }

    table.grid {
      width: ${CONTENT_WIDTH}pt;
      border-collapse: collapse;
      table-layout: fixed;
    }
    table.grid th, table.grid td {
      border: 0.75pt solid #000;
      padding: 2.5pt 4pt;
      vertical-align: top;
      text-align: left;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    table.grid th { font-weight: bold; }

    .section-cell, .section-title {
      background: #a6a6a6;
      font-weight: bold;
      font-size: 10pt;
    }
    .section-cell { height: 22pt; vertical-align: middle !important; }
    .section-title {
      border: 0.75pt solid #000;
      padding: 4pt 6pt 5pt;
      break-inside: avoid;
      break-after: avoid;
    }
    .section-title .instruction {
      font-weight: normal;
      font-style: italic;
      font-size: 7.5pt;
      margin-top: 1pt;
    }
    /* Shares its top line with the section title above it. */
    .section-title + table.grid { margin-top: -0.75pt; }

    .subhead {
      background: #d9d9d9;
      font-size: 10pt;
      padding: 1pt 6pt !important;
      height: 16pt;
    }
    .basic .label { font-size: 10pt; vertical-align: middle; padding-left: 6pt; }
    .basic .value { font-size: 10pt; }
    .basic .middle { vertical-align: middle; }
    .quarter-row td, .quarter-row th { height: 20.7pt; }
    .fiscal-row td, .fiscal-row th { height: 27.3pt; }
    .quarters { vertical-align: middle !important; white-space: nowrap !important; }
    .quarter { display: inline-block; width: 25%; font-size: 10pt; }
    .box {
      display: inline-block;
      position: relative;
      width: 8pt;
      height: 8pt;
      margin: 0 5pt 0 1pt;
      border: 1.25pt solid #000;
      vertical-align: -0.5pt;
    }
    .box.checked::after {
      content: '';
      position: absolute;
      left: 1.6pt;
      top: -1.5pt;
      width: 2.5pt;
      height: 5.5pt;
      border: solid #000;
      border-width: 0 1.3pt 1.3pt 0;
      transform: rotate(45deg);
    }

    /* The page-wide answer boxes stretch to the bottom of their page, like the template. */
    .fill-box {
      border: 0.75pt solid #000;
      border-top: none;
      padding: 5pt 6pt;
      font-size: 10pt;
      line-height: 1.3;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      box-decoration-break: clone;
      -webkit-box-decoration-break: clone;
    }

    table.rows thead th {
      background: #d9d9d9;
      text-align: center;
      vertical-align: middle;
      height: 34.5pt;
      font-size: 9.5pt;
    }
    table.rows thead { display: table-header-group; }
    table.rows tbody td { height: ${ROW_HEIGHT}pt; }
    table.rows tr { break-inside: avoid; }
    table.rows td.no { text-align: center; vertical-align: middle; }
    table.rows td.link { font-size: 8.5pt; }

    table.signatures th, table.signatures td { font-size: 10pt; }
    .sig-head th { height: 17.5pt; padding: 1pt 6pt; }
    .sig-signature th, .sig-signature td { height: 37pt; }
    .sig-name th, .sig-name td { height: 41.5pt; }
    .sig-date th, .sig-date td { height: 22pt; vertical-align: middle; }
    table.signatures tr > th:first-child { padding-left: 6pt; }
    /* The cell holds markup, not text, so its own whitespace must not print; the text inside does. */
    .name-cell { text-align: center !important; padding: 2pt 4pt !important; white-space: normal !important; }
    .name-cell > div { white-space: pre-wrap; }
    .signatory {
      width: 150pt;
      margin: 10pt auto 0;
      min-height: 12pt;
      border-bottom: 0.9pt solid #000;
    }
    .designation { font-size: 9pt; margin-top: 1.5pt; }
    .caption { font-style: italic; font-size: 7.5pt; margin-top: 1.5pt; }
  `;
}

function buildHtml(report: Report, font: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Quarterly Monitoring and Evaluation</title>
<style>${styles(font)}</style>
</head>
<body data-content-height="${CONTENT_HEIGHT}">
  <section class="sheet">${basicInformation(report)}</section>
  <section class="sheet">${qualityObjectives(report)}</section>
  <section class="sheet">${initiatives(report)}</section>
  <section class="sheet">${bestPractices(report)}</section>
  <section class="sheet">${challengesAndOpportunities(report)}${futureGoals(report)}</section>
  <section class="sheet">${signatures(report)}</section>
</body>
</html>`;
}

/**
 * Puppeteer's header template: the official header in the top margin of every page. Placed
 * absolutely because the header box has its own padding, which would push a flowed image
 * down into the page content.
 */
function headerTemplate(header: string): string {
  return `<div style="position:absolute;top:0;left:0;width:${PAGE_WIDTH}pt;height:${MARGIN_TOP}pt;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
    <img src="${header}" style="position:absolute;top:${HEADER_TOP}pt;left:${MARGIN_X}pt;width:${CONTENT_WIDTH}pt;height:${HEADER_HEIGHT}pt;">
  </div>`;
}

/**
 * Lays the page out the way the template is filled. Runs in the page, so it must not use
 * anything from this module's scope.
 *
 *  1. Empty rows fill a table's page down to the bottom when its data fits on that one page,
 *     so a short section still looks like the printed form. A table whose data runs onto
 *     further pages gets no empty rows: it simply grows by as many rows as it has data.
 *  2. Each page-wide answer box is stretched down to the bottom of its page.
 *
 * Chromium does not paginate until it prints, so page breaks are worked out here from the
 * laid-out heights: a sheet starts on a new page, rows never split (break-inside: avoid), a
 * section title moves to the next page with its heading row and first row, and a table's
 * heading row repeats at the top of every page it continues on.
 */
function prepareForPrint(): void {
  const px = 96 / 72;
  // Two points of slack, so a rounding difference cannot push a row Chromium would fit.
  const pageHeight = Number(document.body.dataset.contentHeight) * px - 2 * px;
  const heightOf = (el: Element | null | undefined) =>
    el ? el.getBoundingClientRect().height : 0;

  /** The page index of every padding row in a sheet, in document order. */
  const paginate = (sheet: Element) => {
    const pages = new Map<Element, number>();
    let page = 0;
    let y = 0;
    const children = Array.from(sheet.children);
    children.forEach((child, index) => {
      if (child.matches('table.rows')) {
        const head = child.querySelector('thead');
        const headHeight = heightOf(head);
        const rows = Array.from(child.querySelectorAll('tbody > tr'));
        const first = heightOf(rows[0]);
        if (y > 0 && y + headHeight + first > pageHeight) {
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
        return;
      }

      let blockHeight = heightOf(child);
      // A section title keeps with the heading row and first row of the table after it.
      const next = children[index + 1];
      if (child.matches('.section-title') && next?.matches('table.rows')) {
        blockHeight +=
          heightOf(next.querySelector('thead')) +
          heightOf(next.querySelector('tbody > tr'));
      }
      if (y > 0 && y + blockHeight > pageHeight) {
        page += 1;
        y = 0;
      }
      y += heightOf(child);
    });
    return pages;
  };

  document.querySelectorAll('.sheet').forEach((sheet) => {
    // Tables later in a sheet move up when padding above them is removed, so the sheet is
    // paginated again after each table.
    sheet.querySelectorAll('table.rows').forEach((table) => {
      const pages = paginate(sheet);
      const rows = Array.from(table.querySelectorAll('tbody > tr'));
      const real = rows.filter((row) => !row.classList.contains('pad'));
      const firstPage = pages.get(rows[0]) ?? 0;
      const lastPage = real.length
        ? (pages.get(real[real.length - 1]) ?? 0)
        : firstPage;
      const fitsOnePage = lastPage === firstPage;
      rows
        .filter(
          (row) =>
            row.classList.contains('pad') &&
            (!fitsOnePage || (pages.get(row) ?? 0) > lastPage),
        )
        .forEach((row) => row.remove());
    });
  });

  document.querySelectorAll<HTMLElement>('[data-fill-page]').forEach((box) => {
    const sheet = box.closest('.sheet');
    if (!sheet) return;
    const top =
      box.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
    const fill = pageHeight - top;
    if (fill > 0) box.style.minHeight = `${fill}px`;
  });
}

export async function renderPdfReport(
  report: Report,
  // Kept for the existing ?flatten= query: the AcroForm template had editable fields, the
  // printed page has none, so there is nothing left to flatten.
  _flatten: boolean = true,
): Promise<StreamableFile> {
  const { header, font } = await loadAssets();

  const bytes = await htmlToPdf(buildHtml(report, font), {
    beforePrint: prepareForPrint,
    pdf: {
      width: `${PAGE_WIDTH}pt`,
      height: `${PAGE_HEIGHT}pt`,
      margin: {
        top: `${MARGIN_TOP}pt`,
        right: `${MARGIN_X}pt`,
        bottom: `${MARGIN_BOTTOM}pt`,
        left: `${MARGIN_X}pt`,
      },
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: headerTemplate(header),
      footerTemplate: '<span></span>',
    },
  });

  const basic = report.basic_information;
  const filename = `upr-report-${basic.fiscal_year}-Q${basic.quarter}.pdf`;
  return new StreamableFile(Buffer.from(bytes), {
    type: 'application/pdf',
    disposition: `attachment; filename="${filename}"`,
  });
}
