import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — seeds the predefined material indicators 01..06 into cpes_material_indicators
 * (created by Migration20261215000000_CpesMaterialIndicators; title and description were
 * replaced by indicator in Migration20261215005000_CpesMaterialIndicatorText).
 *
 * A row counts as already seeded when its indicator_code exists (the table's unique key);
 * it is then left as is, so edits made through the API are kept and running this again
 * changes nothing.
 *
 * Fill in indicator for every entry before running: validate() rejects empty
 * values, so the migration fails instead of being recorded as applied with no data.
 *
 * down() removes the seeded rows, except those already used by a workmanship material
 * requirement.
 */

interface SeedMaterialIndicator {
  indicatorCode: string;
  indicator: string;
}

type TextKey = keyof SeedMaterialIndicator;
type LimitedKey = Exclude<TextKey, 'indicator'>;

// Column limits in cpes_material_indicators. indicator is text: no limit.
const MAX_LENGTH: Record<LimitedKey, number> = {
  indicatorCode: 10,
};
const TEXT_KEYS: TextKey[] = ['indicatorCode', 'indicator'];

// TODO: fill in indicator from the CPES form.
const INDICATORS: SeedMaterialIndicator[] = [
  {
    indicatorCode: '01',
    indicator:
      'Material complied and passed test requirements with Philippines National Standards (PNS)/ import Commodity Certificate (ICC) and/or specified type/class/brand',
  },
  {
    indicatorCode: '02',
    indicator:
      'Materials are correctly stored and handled to prevent damage, deterioration and theft',
  },
  {
    indicatorCode: '03',
    indicator:
      'Non-conforming materials are identified and segregated against inadvertent use',
  },
  {
    indicatorCode: '04',
    indicator:
      'Evidence is supplied to verify that specified materials were used in the project',
  },
  {
    indicatorCode: '05',
    indicator:
      'Materials records are clearly legible, complete, traceable to project and readily available',
  },
  {
    indicatorCode: '06',
    indicator:
      'Materials containing chemical such as paints, coating, adhesives,sealants, etc. shall not contain Volatile Organic Compounds (VOC) or should be within the levels tolerable to humans are specified in Table 23 of the Philippines Green Building Code',
  },
];

// SQL string literal. The seed data is fixed, but quotes are still escaped.
function quote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function validate(indicators: SeedMaterialIndicator[]): void {
  const seen = new Set<string>();
  for (const indicator of indicators) {
    for (const key of TEXT_KEYS) {
      if (!indicator[key].trim()) {
        throw new Error(
          `Material indicator ${indicator.indicatorCode || '(no code)'}: ${key} is empty`,
        );
      }
    }
    for (const [key, max] of Object.entries(MAX_LENGTH)) {
      const value = indicator[key as LimitedKey];
      if (value.length > max) {
        throw new Error(
          `Material indicator ${indicator.indicatorCode}: ${key} is ${value.length} characters, the column allows ${max}`,
        );
      }
    }
    if (seen.has(indicator.indicatorCode)) {
      throw new Error(
        `Material indicator ${indicator.indicatorCode} is listed twice`,
      );
    }
    seen.add(indicator.indicatorCode);
  }
}

export class Migration20261215010000_SeedCpesMaterialIndicators extends Migration {
  override async up(): Promise<void> {
    validate(INDICATORS);
    if (INDICATORS.length === 0) return;

    const rows = INDICATORS.map(
      (i) => `(${quote(i.indicatorCode)}, ${quote(i.indicator)})`,
    ).join(',\n        ');

    this.addSql(`
      insert into "cpes_material_indicators" ("indicator_code", "indicator")
      values
        ${rows}
      on conflict ("indicator_code") do nothing;
    `);
  }

  override async down(): Promise<void> {
    if (INDICATORS.length === 0) return;

    const codes = INDICATORS.map((i) => quote(i.indicatorCode)).join(', ');

    this.addSql(`
      delete from "cpes_material_indicators" m
      where m.indicator_code in (${codes})
        and not exists (
          select 1 from "cpes_workmanship_material_requirements" r
          where r.material_indicator_id = m.id
        );
    `);
  }
}
