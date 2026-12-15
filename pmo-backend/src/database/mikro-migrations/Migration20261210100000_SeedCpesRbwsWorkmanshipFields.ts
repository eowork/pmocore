import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — seeds the RBWS (WorkmanshipType.RBWS, roads and bridges) workmanship fields into
 * cpes_workmanship_fields. Same rules as Migration20261210080000_SeedCpesHbwsWorkmanshipFields.
 *
 * Add one entry to FIELDS per sub-item and category. A row counts as already seeded when
 * an RBWS row with the same item_code, sub_item_code and category exists (the table's
 * unique key); it is then left as is, so edits made through the API are kept and running this
 * again changes nothing. While FIELDS is empty this migration does nothing.
 *
 * The unique key includes workmanship_type
 * (Migration20261210079500_CpesWorkmanshipFieldUniqueByType), so codes used by HBWS or
 * IRWS do not block RBWS rows.
 *
 * category is MAJOR, MINOR or NONE (WorkmanshipCategory); leave it out for NONE.
 *
 * down() removes the seeded rows, except those already used by an assessment or a
 * material requirement.
 */

// Kept as literals rather than importing WorkmanshipCategory, so this migration does not
// change if the enum does later.
type Category = 'MAJOR' | 'MINOR' | 'NONE';
const CATEGORIES: Category[] = ['MAJOR', 'MINOR', 'NONE'];

interface SeedWorkmanshipField {
  itemCode: string;
  itemTitle: string;
  subItemCode: string;
  indicator: string;
  resultType: string;
  // Defaults to NONE.
  category?: Category;
}

type TextKey = Exclude<keyof SeedWorkmanshipField, 'category'>;
type LimitedKey = Exclude<TextKey, 'indicator'>;

const WORKMANSHIP_TYPE = 'RBWS';

// Column limits in cpes_workmanship_fields. A longer value would fail the insert, so it is
// rejected up front with the offending sub-item named. indicator is text: no limit.
const MAX_LENGTH: Record<LimitedKey, number> = {
  itemCode: 50,
  itemTitle: 255,
  subItemCode: 50,
  resultType: 100,
};
const TEXT_KEYS: TextKey[] = [
  'itemCode',
  'itemTitle',
  'subItemCode',
  'indicator',
  'resultType',
];

const FIELDS: SeedWorkmanshipField[] = [
  // One entry per sub-item and category, e.g.:
  {
    itemCode: '100',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'RBWS-100-01',
    category: 'MAJOR',
    indicator:
      'Proper removal of undisputed stumps, roots and non-perishable solid objects/structures, vegetation, debris, tree and other obstructions (outside carriageway)',
    resultType: 'division',
  },
  {
    itemCode: '100',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'RBWS-100-01',
    category: 'MINOR',
    indicator:
      'Proper removal of undisputed stumps, roots and non-perishable solid objects/structures, vegetation, debris, tree and other obstructions (outside carriageway)',
    resultType: 'division',
  },
  {
    itemCode: '100',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'RBWS-100-02',
    category: 'MINOR',
    indicator: 'Conformance to proper disposal',
    resultType: 'division',
  },
  // Removal of Structure and Obstruction
  {
    itemCode: '101',
    itemTitle: 'Removal of Structure and Obstruction',
    subItemCode: 'RBWS-101-01',
    category: 'MAJOR',
    indicator:
      'Proper removal of undisputed stumps, roots and non-perishable solid objects/structures, vegetation, debris, tree and other obstructions (outside carriageway)',
    resultType: 'division',
  },
  {
    itemCode: '101',
    itemTitle: 'Removal of Structure and Obstruction',
    subItemCode: 'RBWS-101-01',
    category: 'MINOR',
    indicator:
      'Proper removal of undisputed stumps, roots and non-perishable solid objects/structures, vegetation, debris, tree and other obstructions (outside carriageway)',
    resultType: 'division',
  },
  {
    itemCode: '101',
    itemTitle: 'Removal of Structure and Obstruction',
    subItemCode: 'RBWS-101-02',
    category: 'MINOR',
    indicator: 'Conformance to proper disposal',
    resultType: 'division',
  },
  // Excavation
  {
    itemCode: '102',
    itemTitle: 'Excavation',
    subItemCode: 'RBWS-102-01',
    category: 'MAJOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '102',
    itemTitle: 'Excavation',
    subItemCode: 'RBWS-102-01',
    category: 'MINOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '102',
    itemTitle: 'Excavation',
    subItemCode: 'RBWS-102-02',
    category: 'MINOR',
    indicator: 'Adherence to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '102',
    itemTitle: 'Excavation',
    subItemCode: 'RBWS-102-03',
    category: 'MINOR',
    indicator: 'Conformance to proper disposal',
    resultType: 'division',
  },
  // Structure Excavation
  {
    itemCode: '103',
    itemTitle: 'Structure Excavation',
    subItemCode: 'RBWS-103-01',
    category: 'MAJOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '103',
    itemTitle: 'Structure Excavation',
    subItemCode: 'RBWS-103-01',
    category: 'MINOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '103',
    itemTitle: 'Structure Excavation',
    subItemCode: 'RBWS-103-02',
    category: 'MINOR',
    indicator: 'Adherence to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '103',
    itemTitle: 'Structure Excavation',
    subItemCode: 'RBWS-103-03',
    category: 'MINOR',
    indicator: 'Conformance to proper disposal',
    resultType: 'division',
  },
  // Embankment
  {
    itemCode: '104',
    itemTitle: 'Embankment',
    subItemCode: 'RBWS-104-01',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering, item 105 not undertaken)',
    resultType: 'division',
  },
  {
    itemCode: '104',
    itemTitle: 'Embankment',
    subItemCode: 'RBWS-104-02',
    category: 'MAJOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (if no longer correctible, e.g. with in-placed structure)',
    resultType: 'division',
  },
  {
    itemCode: '104',
    itemTitle: 'Embankment',
    subItemCode: 'RBWS-104-03',
    category: 'MAJOR',
    indicator:
      'Adherence to compaction procedure and required equipment (if no longer correctible, e.g. done in layers but did not meet the required compaction and succeeding layer was laid)',
    resultType: 'division',
  },
  {
    itemCode: '104',
    itemTitle: 'Embankment',
    subItemCode: 'RBWS-104-01',
    category: 'MINOR',
    indicator: 'Adherence to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '104',
    itemTitle: 'Embankment',
    subItemCode: 'RBWS-104-02',
    category: 'MINOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '104',
    itemTitle: 'Embankment',
    subItemCode: 'RBWS-104-03',
    category: 'MINOR',
    indicator:
      'Adherence to compaction procedure and required equipment (correctible)',
    resultType: 'division',
  },
  // Subgrade Preparation
  {
    itemCode: '105',
    itemTitle: 'Subgrade Preparation',
    subItemCode: 'RBWS-105-01',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '105',
    itemTitle: 'Subgrade Preparation',
    subItemCode: 'RBWS-105-02',
    category: 'MAJOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (if no longer correctible, e.g. with in-placed structure)',
    resultType: 'division',
  },
  {
    itemCode: '105',
    itemTitle: 'Subgrade Preparation',
    subItemCode: 'RBWS-105-03',
    category: 'MAJOR',
    indicator:
      'Adherence to compaction procedure and required equipment (if no longer correctible, e.g. done in layers but did not meet the required compaction and succeeding layer was laid)',
    resultType: 'division',
  },
  {
    itemCode: '105',
    itemTitle: 'Subgrade Preparation',
    subItemCode: 'RBWS-105-01',
    category: 'MINOR',
    indicator: 'Adherence to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '105',
    itemTitle: 'Subgrade Preparation',
    subItemCode: 'RBWS-105-02',
    category: 'MINOR',
    indicator:
      'Conformance with approved/specified tolerances for lines, grades, cross-section, elevation, & dimensions (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '105',
    itemTitle: 'Subgrade Preparation',
    subItemCode: 'RBWS-105-03',
    category: 'MINOR',
    indicator:
      'Adherence to compaction procedure and required equipment (correctible)',
    resultType: 'division',
  },
  // item 106 Compaction Eqpt. & Density Control Strips
  {
    itemCode: '106',
    itemTitle: 'Compaction Equipment and Density Control Strips',
    // TODO: indicator was a copy of RBWS-107-01 (Overhaul); replaced with a placeholder,
    // confirm the text from the CPES form.
    subItemCode: 'RBWS-106-01',
    category: 'MAJOR',
    indicator:
      'Conformance to the required compaction equipment and density control strips',
    resultType: 'division',
  },
  {
    itemCode: '107',
    itemTitle: 'Overhaul',
    subItemCode: 'RBWS-107-01',
    category: 'MAJOR',
    indicator:
      'Hauling distance for excavated materials claimed/considered overhaul beyond freehaul distance',
    resultType: 'division',
  },
  // Item 200 Aggregate Sub-Base Course
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '200',
    itemTitle: 'Aggregate Sub-Base Course',
    subItemCode: 'RBWS-200-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // Item 201 Aggregate Base Course
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '201',
    itemTitle: 'Aggregate Base Course',
    subItemCode: 'RBWS-201-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // item 202 Crushed Aggregate Base

  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '202',
    itemTitle: 'Crushed Aggregate Base',
    subItemCode: 'RBWS-202-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // 203 Lime stabilized Road Mix Base
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '203',
    itemTitle: 'Lime Stabilized Road Mix Base',
    subItemCode: 'RBWS-203-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // 204 Portland cement Stabilized Road Mix Base

  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '204',
    itemTitle: 'Portland Cement Stabilized Road Mix Base',
    subItemCode: 'RBWS-204-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // 205 Asphalt Stabilized Road Base
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '205',
    itemTitle: 'Asphalt Stabilized Road Base',
    subItemCode: 'RBWS-205-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // Portland Cement Treated Plant Mix Base
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '206',
    itemTitle: 'Portland Cement Treated Plant Mix Base',
    subItemCode: 'RBWS-206-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // 300 Aggregate Surface Course
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-02',
    category: 'MAJOR',
    indicator:
      'Adherence to proper construction methodology (if no longer correctible, e.g. layering)',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-03',
    category: 'MAJOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (if no longer correctible, e.g. not extended to shoulder and other succeeding items are already in-placed)',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-01',
    category: 'MINOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-02',
    category: 'MINOR',
    indicator: 'Conformance to required layering',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-03',
    category: 'MINOR',
    indicator:
      'Conformance w/ approved/specified tolerances for lines, grades, cross-section, thickness, elevation, dimensions & plans (correctible)',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-04',
    category: 'MINOR',
    indicator: 'Conformance to the required compaction',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-05',
    category: 'MINOR',
    indicator: 'Sub-base/Base extended to shoulders',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of subbase settlement/upheaval',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Aggregate Surface Course',
    subItemCode: 'RBWS-300-07',
    category: 'MINOR',
    indicator: 'Provision of required stakes',
    resultType: 'division',
  },
  // 301 Bituminous Prime Coat
  {
    itemCode: '301',
    itemTitle: 'Bituminous Prime Coat',
    subItemCode: 'RBWS-301-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Bituminous Prime Coat',
    subItemCode: 'RBWS-301-02',
    category: 'MAJOR',
    indicator: 'Observance of the required drying time',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Bituminous Prime Coat',
    subItemCode: 'RBWS-301-03',
    category: 'MINOR',
    indicator: 'Conformance to the required rate and method of application',
    resultType: 'division',
  },
  // 302 Bituminous Tack Coat
  {
    itemCode: '302',
    itemTitle: 'Bituminous Tack Coat',
    subItemCode: 'RBWS-302-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle: 'Bituminous Tack Coat',
    subItemCode: 'RBWS-302-02',
    category: 'MAJOR',
    indicator: 'Observance of the required drying time',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle: 'Bituminous Tack Coat',
    subItemCode: 'RBWS-302-03',
    category: 'MINOR',
    indicator: 'Conformance to the required rate and method of application',
    resultType: 'division',
  },
  // 303 Bituminous Seal Coat
  {
    itemCode: '303',
    itemTitle: 'Bituminous Seal Coat',
    subItemCode: 'RBWS-303-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Bituminous Seal Coat',
    subItemCode: 'RBWS-303-02',
    category: 'MAJOR',
    indicator: 'Observance of the required drying time',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Bituminous Seal Coat',
    subItemCode: 'RBWS-303-03',
    category: 'MINOR',
    indicator: 'Conformance to the required rate and method of application',
    resultType: 'division',
  },
  // Item 304 Bituminous Surface Treatment
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-02',
    category: 'MAJOR',
    indicator:
      'Monitoring/checking of temperature mix prior to placing/spreading/compaction',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-03',
    category: 'MAJOR',
    indicator: 'Conformance to the temperature required',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-04',
    category: 'MAJOR',
    indicator: 'No alligator and longitudinal cracks',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-05',
    category: 'MAJOR',
    indicator:
      'Conformance to the approved/specified tolerances for thickness, width, length, slope, and cross-section (>10% deficient)',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-06',
    category: 'MAJOR',
    indicator: 'No bleeding on asphalt pavement (>1 sq.m)',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-07',
    category: 'MAJOR',
    indicator: 'No upheaval (severe and needs R/R)',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-08',
    category: 'MAJOR',
    indicator: 'No ravelling (severe and needs R/R)',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-05',
    category: 'MINOR',
    indicator:
      'Conformance to the approved/specified tolerances for thickness, width, length, slope, and cross-section (<10% deficient)',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-06',
    category: 'MINOR',
    indicator: 'No bleeding on asphalt pavement (<1 sq.m)',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-07',
    category: 'MINOR',
    indicator: 'No upheaval',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-08',
    category: 'MINOR',
    indicator: 'No ravelling',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-04',
    category: 'MINOR',
    indicator: 'No temperature cracks',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Bituminous Surface Treatment',
    subItemCode: 'RBWS-304-09',
    category: 'MINOR',
    indicator: 'Conformance to the required density',
    resultType: 'division',
  },
];

// SQL string literal. The seed data is fixed, but quotes are still escaped.
function quote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function validate(fields: SeedWorkmanshipField[]): void {
  const seen = new Set<string>();
  for (const field of fields) {
    for (const key of TEXT_KEYS) {
      if (!field[key].trim()) {
        throw new Error(
          `${field.subItemCode || field.itemCode}: ${key} is empty`,
        );
      }
    }
    for (const [key, max] of Object.entries(MAX_LENGTH)) {
      const value = field[key as LimitedKey];
      if (value.length > max) {
        throw new Error(
          `${field.subItemCode}: ${key} is ${value.length} characters, the column allows ${max}`,
        );
      }
    }
    if (field.category && !CATEGORIES.includes(field.category)) {
      throw new Error(
        `${field.subItemCode}: category must be one of ${CATEGORIES.join(', ')}`,
      );
    }
    // Same key as the cpes_workmanship_fields unique constraint (workmanship_type is fixed
    // for this file): a sub-item code may repeat within an item only with a different
    // category.
    const category = field.category ?? 'NONE';
    const key = `${field.itemCode}|${field.subItemCode}|${category}`;
    if (seen.has(key)) {
      throw new Error(
        `${field.subItemCode} (item ${field.itemCode}, ${category}) is listed twice`,
      );
    }
    seen.add(key);
  }
}

export class Migration20261210100000_SeedCpesRbwsWorkmanshipFields extends Migration {
  override async up(): Promise<void> {
    validate(FIELDS);
    if (FIELDS.length === 0) return;

    const rows = FIELDS.map(
      (f) =>
        `(${quote(f.itemTitle)}, ${quote(f.itemCode)}, ${quote(f.subItemCode)}, ${quote(f.resultType)}, ${quote(f.indicator)}, ${quote(f.category ?? 'NONE')})`,
    ).join(',\n        ');

    this.addSql(`
      insert into "cpes_workmanship_fields"
        ("item_title", "item_code", "sub_item_code", "result_type", "workmanship_type", "indicator", "category")
      select v.item_title, v.item_code, v.sub_item_code, v.result_type, ${quote(WORKMANSHIP_TYPE)}, v.indicator, v.category
      from (values
        ${rows}
      ) as v (item_title, item_code, sub_item_code, result_type, indicator, category)
      where not exists (
        select 1 from "cpes_workmanship_fields" w
        where w.workmanship_type = ${quote(WORKMANSHIP_TYPE)}
          and w.item_code = v.item_code
          and w.sub_item_code is not distinct from v.sub_item_code
          and w.category = v.category
      );
    `);
  }

  override async down(): Promise<void> {
    if (FIELDS.length === 0) return;

    const keys = FIELDS.map(
      (f) =>
        `(${quote(f.itemCode)}, ${quote(f.subItemCode)}, ${quote(f.category ?? 'NONE')})`,
    ).join(', ');

    this.addSql(`
      delete from "cpes_workmanship_fields" w
      where w.workmanship_type = ${quote(WORKMANSHIP_TYPE)}
        and (w.item_code, w.sub_item_code, w.category) in (${keys})
        and not exists (select 1 from "cpes_workmanship_assessments" a where a.workmanship_field_id = w.id)
        and not exists (select 1 from "cpes_workmanship_material_requirements" r where r.workmanship_field_id = w.id);
    `);
  }
}
