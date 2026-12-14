import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — seeds the IRWS (WorkmanshipType.IRWS) workmanship fields into
 * cpes_workmanship_fields. Same rules as Migration20261210080000_SeedCpesHbwsWorkmanshipFields.
 *
 * Add one entry to FIELDS per sub-item and category. A row counts as already seeded when
 * an IRWS row with the same item_code, sub_item_code and category exists (the table's
 * unique key); it is then left as is, so edits made through the API are kept and running this
 * again changes nothing. While FIELDS is empty this migration does nothing.
 *
 * The unique key includes workmanship_type
 * (Migration20261210079500_CpesWorkmanshipFieldUniqueByType), so codes used by HBWS
 * do not block IRWS rows.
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

const WORKMANSHIP_TYPE = 'IRWS';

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
    itemCode: '002',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'IRWS-002-01',
    category: 'MAJOR',
    indicator:
      'Existing adjacent facilities, properties and utilities are protected from damages',
    resultType: 'division',
  },
  {
    itemCode: '002',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'IRWS-002-01',
    category: 'MINOR',
    indicator:
      'Existing adjacent facilities, properties and utilities are protected from damages',
    resultType: 'division',
  },
  {
    itemCode: '002',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'IRWS-002-02',
    category: 'MINOR',
    indicator:
      'The entire right of way for irrigation structures borrow and stockpile area cleared of all vegetation, trees except those to be preserved',
    resultType: 'division',
  },
  {
    itemCode: '002',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'IRWS-002-03',
    category: 'MINOR',
    indicator:
      'Swampy and/or second growth forested areas suitably dried prior to clearing',
    resultType: 'division',
  },
  {
    itemCode: '002',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'IRWS-002-04',
    category: 'MINOR',
    indicator: 'Proper disposal of combustible materials',
    resultType: 'division',
  },
  {
    itemCode: '002',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'IRWS-002-05',
    category: 'MINOR',
    indicator:
      'Unsuitable materials completely removed up to specified/designed depth',
    resultType: 'division',
  },
  // ITEM 003 Diversion Care of River During Construction and Dewatering of Foundation
  {
    itemCode: '003',
    itemTitle:
      'Diversion and Care of River During Construction and Dewatering of Foundation',
    subItemCode: 'IRWS-003-01',
    category: 'MAJOR',
    indicator:
      'Conformance to agency approved plan on the types, location, arrangement of river diversion',
    resultType: 'division',
  },
  {
    itemCode: '003',
    itemTitle:
      'Diversion and Care of River During Construction and Dewatering of Foundation',
    subItemCode: 'IRWS-003-02',
    category: 'MAJOR',
    indicator: 'Construction operations performed in the dry',
    resultType: 'division',
  },
  // Canal/Channel Excavation
  {
    itemCode: '004',
    itemTitle: 'Canal/Channel Excavation',
    subItemCode: 'IRWS-004-01',
    category: 'MAJOR',
    indicator:
      'No damages on adjoining structures, no unduly large excavation and no destabilization of grounds occurred after blasting',
    resultType: 'division',
  },
  {
    itemCode: '004',
    itemTitle: 'Canal/Channel Excavation',
    subItemCode: 'IRWS-004-02',
    category: 'MAJOR',
    indicator:
      'Slope protection from land sliding in deep cut excavation provided',
    resultType: 'division',
  },
  {
    itemCode: '004',
    itemTitle: 'Canal/Channel Excavation',
    subItemCode: 'IRWS-004-03',
    category: 'MINOR',
    indicator:
      'Horizontal and vertical controls are complete and properly established',
    resultType: 'division',
  },
  {
    itemCode: '004',
    itemTitle: 'Canal/Channel Excavation',
    subItemCode: 'IRWS-004-04',
    category: 'MINOR',
    indicator:
      'Excavation true to lines, slopes and profiles as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '004',
    itemTitle: 'Canal/Channel Excavation',
    subItemCode: 'IRWS-004-05',
    category: 'MINOR',
    indicator: 'Drilling and blasting operation approved by the agency',
    resultType: 'division',
  },
  {
    itemCode: '004',
    itemTitle: 'Canal/Channel Excavation',
    subItemCode: 'IRWS-004-06',
    category: 'MINOR',
    indicator:
      'Work area cleaned and cleared, foreign materials properly disposed',
    resultType: 'division',
  },
  // Structure Excavation
  {
    itemCode: '006',
    itemTitle: 'Structure Excavation',
    subItemCode: 'IRWS-006-01',
    category: 'MAJOR',
    indicator: 'No damages to adjoining structures due to improper blasting',
    resultType: 'division',
  },
  {
    itemCode: '006',
    itemTitle: 'Structure Excavation',
    subItemCode: 'IRWS-006-02',
    category: 'MAJOR',
    indicator:
      'Slope protection from land sliding in deep cut excavation provided',
    resultType: 'division',
  },
  {
    itemCode: '006',
    itemTitle: 'Structure Excavation',
    subItemCode: 'IRWS-006-03',
    category: 'MINOR',
    indicator:
      'Excavation and compaction of foundation true to lines and grades',
    resultType: 'division',
  },
  {
    itemCode: '006',
    itemTitle: 'Structure Excavation',
    subItemCode: 'IRWS-006-04',
    category: 'MINOR',
    indicator:
      'Conformance to concrete backfilling or embankment and compaction for over excavated materials',
    resultType: 'division',
  },
  {
    itemCode: '006',
    itemTitle: 'Structure Excavation',
    subItemCode: 'IRWS-006-05',
    category: 'MINOR',
    indicator: 'Provision of side & bottom weepholes on rock excavation',
    resultType: 'division',
  },
  {
    itemCode: '006',
    itemTitle: 'Structure Excavation',
    subItemCode: 'IRWS-006-06',
    category: 'MINOR',
    indicator:
      'Surface where concrete will be placed trimmed and cleaned thoroughly',
    resultType: 'division',
  },
  // Drilling and Grouting
  {
    itemCode: '007',
    itemTitle: 'Drilling and Grouting',
    subItemCode: 'IRWS-007-01',
    category: 'MAJOR',
    indicator:
      'Holes drilled in proper location, direction and depth as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '007',
    itemTitle: 'Drilling and Grouting',
    subItemCode: 'IRWS-007-02',
    category: 'MAJOR',
    indicator:
      'Drilling and blasting of holes done in accordance to specification and construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '007',
    itemTitle: 'Drilling and Grouting',
    subItemCode: 'IRWS-007-03',
    category: 'MINOR',
    indicator:
      'Surfaces affected by drilling and grouting operations cleaned and restored',
    resultType: 'division',
  },
  {
    itemCode: '007',
    itemTitle: 'Drilling and Grouting',
    subItemCode: 'IRWS-007-04',
    category: 'MINOR',
    indicator: 'Steel pipes installed according to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '007',
    itemTitle: 'Drilling and Grouting',
    subItemCode: 'IRWS-007-05',
    category: 'MINOR',
    indicator:
      'Accurate geological logs of all exploratory holes drilled provided',
    resultType: 'division',
  },
  {
    itemCode: '007',
    itemTitle: 'Drilling and Grouting',
    subItemCode: 'IRWS-007-06',
    category: 'MINOR',
    indicator:
      'Records of all exploratory holes and grouting operations submitted in accordance with agreed form of drawings and reports.',
    resultType: 'division',
  },
  // Farm and Drainage Ditch Construction
  {
    itemCode: '008',
    itemTitle: 'Farm and Drainage Ditch Construction',
    subItemCode: 'IRWS-008-01',
    category: 'MAJOR',
    indicator: 'Location and alignment conforms to plans and maps',
    resultType: 'division',
  },
  {
    itemCode: '008',
    itemTitle: 'Farm and Drainage Ditch Construction',
    subItemCode: 'IRWS-008-02',
    category: 'MINOR',
    indicator:
      'Excavation conforms to the section and dimension as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '008',
    itemTitle: 'Farm and Drainage Ditch Construction',
    subItemCode: 'IRWS-008-03',
    category: 'MINOR',
    indicator: 'Areas saturated before excavation',
    resultType: 'division',
  },
  {
    itemCode: '008',
    itemTitle: 'Farm and Drainage Ditch Construction',
    subItemCode: 'IRWS-008-04',
    category: 'MINOR',
    indicator:
      'Conformance to required density or degree of compaction of filling materials',
    resultType: 'division',
  },
  {
    itemCode: '008',
    itemTitle: 'Farm and Drainage Ditch Construction',
    subItemCode: 'IRWS-008-05',
    category: 'MINOR',
    indicator:
      'Compacted embankment constructed true to lines, grades, dimensions and prepared foundation',
    resultType: 'division',
  },
  // Overhaul
  {
    itemCode: '009',
    itemTitle: 'Overhaul',
    subItemCode: 'IRWS-009-01',
    category: 'MAJOR',
    indicator:
      'Source and location of overhaul materials acceptable as to quality and quantity approved by Engineer',
    resultType: 'division',
  },
  {
    itemCode: '009',
    itemTitle: 'Overhaul',
    subItemCode: 'IRWS-009-02',
    category: 'MINOR',
    indicator:
      'Overhaul materials for embankment or structure backfill free from organic materials',
    resultType: 'division',
  },
  {
    itemCode: '009',
    itemTitle: 'Overhaul',
    subItemCode: 'IRWS-009-03',
    category: 'MINOR',
    indicator:
      'Waste materials properly placed in waste disposal areas, leveled and slope to drain',
    resultType: 'division',
  },
  // Side Borrow
  {
    itemCode: '010',
    itemTitle: 'Side Borrow',
    subItemCode: 'IRWS-010-01',
    category: 'MAJOR',
    indicator: 'Conformance to compaction methodology',
    resultType: 'division',
  },
  {
    itemCode: '010',
    itemTitle: 'Side Borrow',
    subItemCode: 'IRWS-010-02',
    category: 'MAJOR',
    indicator: 'Borrow area leveled, destroyed paddies restored',
    resultType: 'division',
  },
  {
    itemCode: '010',
    itemTitle: 'Side Borrow',
    subItemCode: 'IRWS-010-03',
    category: 'MINOR',
    indicator:
      'Top soil material on side borrow areas properly cleared and grubbed',
    resultType: 'division',
  },
  {
    itemCode: '010',
    itemTitle: 'Side Borrow',
    subItemCode: 'IRWS-010-04',
    category: 'MINOR',
    indicator: 'Conformance to lines, grades and depth of excavation',
    resultType: 'division',
  },
  // Borrow Haul
  {
    itemCode: '011',
    itemTitle: 'Borrow Haul',
    subItemCode: 'IRWS-011-01',
    category: 'MAJOR',
    indicator:
      'Source and location of borrow haul materials acceptable as to quality and quantity approved by the Engineer',
    resultType: 'division',
  },
  {
    itemCode: '011',
    itemTitle: 'Borrow Haul',
    subItemCode: 'IRWS-011-02',
    category: 'MINOR',
    indicator:
      'Borrow haul pits properly staked, cleared, grubbed, stripped of all unsuitable materials',
    resultType: 'division',
  },
  {
    itemCode: '011',
    itemTitle: 'Borrow Haul',
    subItemCode: 'IRWS-011-03',
    category: 'MINOR',
    indicator: 'Right of way properly acquired and accessed',
    resultType: 'division',
  },
  {
    itemCode: '011',
    itemTitle: 'Borrow Haul',
    subItemCode: 'IRWS-011-04',
    category: 'MINOR',
    indicator: 'Haul roads constructed and properly maintained',
    resultType: 'division',
  },
  {
    itemCode: '011',
    itemTitle: 'Borrow Haul',
    subItemCode: 'IRWS-011-05',
    category: 'MINOR',
    indicator: 'Borrow pits properly drained',
    resultType: 'division',
  },
  {
    itemCode: '011',
    itemTitle: 'Borrow Haul',
    subItemCode: 'IRWS-011-06',
    category: 'MINOR',
    indicator: 'Stripped top soil returned to smooth and even surface',
    resultType: 'division',
  },
  //  Structure Backfill
  {
    itemCode: '012',
    itemTitle: 'Structure Backfill',
    subItemCode: 'IRWS-012-01',
    category: 'MAJOR',
    indicator:
      'Compliance to proper construction methodology (compacted layers as specified)',
    resultType: 'division',
  },
  {
    itemCode: '012',
    itemTitle: 'Structure Backfill',
    subItemCode: 'IRWS-012-02',
    category: 'MINOR',
    indicator: 'Proper removal of rubbish, mud, loose materials',
    resultType: 'division',
  },
  {
    itemCode: '012',
    itemTitle: 'Structure Backfill',
    subItemCode: 'IRWS-012-03',
    category: 'MINOR',
    indicator: 'Dewatering of excavation pit conducted',
    resultType: 'division',
  },
  {
    itemCode: '012',
    itemTitle: 'Structure Backfill',
    subItemCode: 'IRWS-012-04',
    category: 'MINOR',
    indicator: 'Conformance to required degree of compaction',
    resultType: 'division',
  },
  // Embankment Construction and Compaction
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-01',
    category: 'MAJOR',
    indicator:
      'Constructed in horizontal layers, thickness of layers not exceeding 15 cm. after compaction',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-02',
    category: 'MAJOR',
    indicator: 'Conformance to required equipment',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-03',
    category: 'MAJOR',
    indicator: 'Conformance to required degree of compaction',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-04',
    category: 'MINOR',
    indicator:
      'Compacted embankment constructed true to lines, grades, dimensions and prepared foundations',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-05',
    category: 'MINOR',
    indicator: 'Ground surface scarified to the desired depth',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-06',
    category: 'MINOR',
    indicator:
      'Unsuitable materials removed and replaced with suitable materials',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-07',
    category: 'MINOR',
    indicator: 'Top soil of the foundation area for swampy ground stripped',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-08',
    category: 'MINOR',
    indicator:
      'Slope of hillside horizontally cut when embankment are made on hillside (parallel, abutting, crossing over)',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-09',
    category: 'MINOR',
    indicator:
      'Slope of hillside recompacted along with new embankment materials',
    resultType: 'division',
  },
  {
    itemCode: '013',
    itemTitle: 'Embankment Construction and Compaction',
    subItemCode: 'IRWS-013-10',
    category: 'MINOR',
    indicator: 'Proper surface drainage provided',
    resultType: 'division',
  },
  // Roads
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-01',
    category: 'MAJOR',
    indicator: 'In-placed materials conforms with plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-02',
    category: 'MAJOR',
    indicator: 'Conformance to required degree of compaction',
    resultType: 'division',
  },
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-03',
    category: 'MINOR',
    indicator: 'Conformance to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-04',
    category: 'MINOR',
    indicator:
      'Road surfacing materials and shoulder materials did not mix during spreading',
    resultType: 'division',
  },
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-05',
    category: 'MINOR',
    indicator:
      'Conformance to the lines, grades and dimensions as indicated in the plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of irregular surface/depression',
    resultType: 'division',
  },
  {
    itemCode: '014',
    itemTitle: 'Road',
    subItemCode: 'IRWS-014-07',
    category: 'MINOR',
    indicator:
      'Blending filter for top coarse materials conforms to specifications',
    resultType: 'division',
  },
  // Concrete Works
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-01',
    category: 'MAJOR',
    indicator: 'No through cracks',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-02',
    category: 'MAJOR',
    indicator: 'No honeycomb or spalling (no exposed rebars/aggregates)',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-03',
    category: 'MAJOR',
    indicator: 'No sagging or bulging',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-04',
    category: 'MAJOR',
    indicator: 'Conformance to the required quality of concrete mix',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-05',
    category: 'MAJOR',
    indicator: 'Provision of camber for RCDG',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-01',
    category: 'MINOR',
    indicator: 'No cracks',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-02',
    category: 'MINOR',
    indicator: 'No honeycomb or spalling',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-03',
    category: 'MINOR',
    indicator: 'No sagging or bulging',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    // TODO: same meaning as IRWS-015-06 MINOR; confirm the correct text.
    subItemCode: 'IRWS-015-04',
    category: 'MINOR',
    indicator: 'No chipping off on concrete cover',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-06',
    category: 'MINOR',
    indicator: 'No chipping off of concrete cover',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-07',
    category: 'MINOR',
    indicator: 'Proper and adequate vibration',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-08',
    category: 'MINOR',
    indicator: 'Conformance to finishing/plastering requirement',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-09',
    category: 'MINOR',
    indicator: 'Conformance to the required concrete cover for rebars',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-10',
    category: 'MINOR',
    indicator:
      'Conformance to the batching, mixing, transporting and discharge time requirements',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-11',
    category: 'MINOR',
    indicator:
      'Conformance to placing requirements that will not result to segregation of aggregates, cold joints and misalignment',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-12',
    category: 'MINOR',
    indicator: 'Conformance to the jointing requirements',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-13',
    category: 'MINOR',
    indicator: 'Proper curing',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-14',
    category: 'MINOR',
    indicator:
      'Conformance to the required dimensions, lines, grades/elevation, locations and crown (for pier)',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-15',
    category: 'MINOR',
    indicator: 'No water ponding on bearing plates',
    resultType: 'division',
  },
  {
    itemCode: '015',
    itemTitle: 'Concrete Works',
    subItemCode: 'IRWS-015-16',
    category: 'MINOR',
    indicator: 'Conformance to elevation of expansion joints',
    resultType: 'division',
  },
  // Concrete Demolition Works
  {
    itemCode: '016',
    itemTitle: 'Concrete Demolition Works',
    subItemCode: 'IRWS-016-01',
    category: 'NONE',
    indicator: 'Undertaken according to plans, operations (drilling, blasting)',
    resultType: 'division',
  },
  {
    itemCode: '016',
    itemTitle: 'Concrete Demolition Works',
    subItemCode: 'IRWS-016-02',
    category: 'NONE',
    indicator: 'Proper removal/disposal of demolished structures',
    resultType: 'division',
  },
  {
    itemCode: '016',
    itemTitle: 'Concrete Demolition Works',
    subItemCode: 'IRWS-016-03',
    category: 'NONE',
    indicator: 'Non-occurrence of damages to the entire/adjacent structure',
    resultType: 'division',
  },
  // Shotcrete
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-01',
    category: 'MAJOR',
    indicator: 'Adherence to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-02',
    category: 'MAJOR',
    indicator: 'Class of shotcrete conforms to specs',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-03',
    category: 'MINOR',
    indicator: 'Surfaces to be in contact with shotcrete prepared/cleaned',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-04',
    category: 'MINOR',
    indicator: 'Proper curing applied',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-05',
    category: 'MINOR',
    indicator:
      'Drainage holes penetrated into the rock according to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-06',
    category: 'MINOR',
    indicator:
      'Welded wire/chain-link fabric free from intensive rust, mud, grease, wax, foreign materials',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-07',
    category: 'MINOR',
    indicator:
      'Welded wire/chain-link fabric installed according to specification',
    resultType: 'division',
  },
  {
    itemCode: '018',
    itemTitle: 'Shotcrete',
    subItemCode: 'IRWS-018-08',
    category: 'MINOR',
    indicator: 'Rebounded concrete not used again as spray materials',
    resultType: 'division',
  },
  // Rubble Masonry
  {
    itemCode: '019',
    itemTitle: 'Rubble Masonry',
    subItemCode: 'IRWS-019-01',
    category: 'MAJOR',
    indicator: 'Conformance to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '019',
    itemTitle: 'Rubble Masonry',
    subItemCode: 'IRWS-019-02',
    category: 'MAJOR',
    indicator: 'Conformance to specified size',
    resultType: 'division',
  },
  {
    itemCode: '019',
    itemTitle: 'Rubble Masonry',
    subItemCode: 'IRWS-019-03',
    category: 'MINOR',
    indicator:
      'Rubble stones installed are clean, sound, durable, resistant to action of water',
    resultType: 'division',
  },
  {
    itemCode: '019',
    itemTitle: 'Rubble Masonry',
    subItemCode: 'IRWS-019-04',
    category: 'MINOR',
    indicator:
      'Stones thoroughly wet and properly covered with concrete binder',
    resultType: 'division',
  },
  {
    itemCode: '019',
    itemTitle: 'Rubble Masonry',
    subItemCode: 'IRWS-019-05',
    category: 'MINOR',
    indicator: 'Conformance to lines, grades, and dimensions',
    resultType: 'division',
  },
  {
    itemCode: '019',
    itemTitle: 'Rubble Masonry',
    subItemCode: 'IRWS-019-06',
    category: 'MINOR',
    indicator: 'Non-occurrence of voids',
    resultType: 'division',
  },
  // Canal Lining
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-01',
    category: 'MAJOR',
    indicator: 'Non displacement of in-placed concrete lining panels',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-02',
    category: 'MAJOR',
    indicator: 'Flap valve weeps installed in accordance to the drawings',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-03',
    category: 'MAJOR',
    indicator: 'Conformance to proper construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-04',
    category: 'MINOR',
    indicator:
      'Trimming according to lines, grades, elevations, dimensions, and cross-sections',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-05',
    category: 'MINOR',
    indicator: 'Impregnated building paper installed prior to concrete pouring',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-06',
    category: 'MINOR',
    indicator:
      'Conformance to the locations of construction joints as shown in the drawings',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-07',
    category: 'MINOR',
    indicator: 'Surface of the lining finished as specified',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-08',
    category: 'MINOR',
    indicator: 'Cold joints are in horizontal and vertical lines',
    resultType: 'division',
  },
  {
    itemCode: '020',
    itemTitle: 'Canal Lining',
    subItemCode: 'IRWS-020-09',
    category: 'MINOR',
    indicator: 'Conformance to jointing requirements',
    resultType: 'division',
  },
  // Concrete Joints and JOints Materials
  {
    itemCode: '021',
    itemTitle: 'Concrete Joints and Joints Materials',
    subItemCode: 'IRWS-021-01',
    category: 'MAJOR',
    indicator: 'Conformance to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '021',
    itemTitle: 'Concrete Joints and Joints Materials',
    subItemCode: 'IRWS-021-02',
    category: 'MAJOR',
    indicator:
      'Contraction and expansion joints constructed at locations indicated in the drawings',
    resultType: 'division',
  },
  {
    itemCode: '021',
    itemTitle: 'Concrete Joints and Joints Materials',
    subItemCode: 'IRWS-021-03',
    category: 'MINOR',
    indicator: 'Non-occurrence of feather edges',
    resultType: 'division',
  },
  {
    itemCode: '021',
    itemTitle: 'Concrete Joints and Joints Materials',
    subItemCode: 'IRWS-021-04',
    category: 'MINOR',
    indicator: 'No chipped-off edges or corners',
    resultType: 'division',
  },
  {
    itemCode: '021',
    itemTitle: 'Concrete Joints and Joints Materials',
    subItemCode: 'IRWS-021-05',
    category: 'MINOR',
    indicator: 'Provision of required amount of sealant',
    resultType: 'division',
  },
  {
    itemCode: '021',
    itemTitle: 'Concrete Joints and Joints Materials',
    subItemCode: 'IRWS-021-06',
    category: 'MINOR',
    indicator: 'Provision of waterstops',
    resultType: 'division',
  },
  // Dowels
  {
    itemCode: '022',
    itemTitle: 'Dowels',
    subItemCode: 'IRWS-022-01',
    category: 'MAJOR',
    indicator: 'In-placed materials conform with plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '022',
    itemTitle: 'Dowels',
    subItemCode: 'IRWS-022-02',
    category: 'MINOR',
    indicator: 'Provision of square nut threaded into the end of dowel bar',
    resultType: 'division',
  },
  {
    itemCode: '022',
    itemTitle: 'Dowels',
    subItemCode: 'IRWS-022-03',
    category: 'MINOR',
    indicator:
      'Properly secured or held in place with cement grout as specified on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '022',
    itemTitle: 'Dowels',
    subItemCode: 'IRWS-022-04',
    category: 'MINOR',
    indicator: 'Drilled dowel holes in accordance with the approved drawings',
    resultType: 'division',
  },
  // Reinforcing Steel Bars
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-02',
    category: 'MAJOR',
    indicator: 'Non-appearance of corrosion on steel reinforcement',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-02',
    category: 'MINOR',
    indicator: 'Non-appearance of corrosion on steel reinforcement',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-03',
    category: 'MINOR',
    indicator:
      'Conformance to approved bar cutting schedule, proper spacing, anchorage, adequate reinforcements',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-04',
    category: 'MINOR',
    indicator:
      'No sign of oil, paint and other deleterious materials on reinforcements',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-05',
    category: 'MINOR',
    indicator:
      'Conformance to jointing requirements, i.e., splicing, welding, etc.',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-06',
    category: 'MINOR',
    indicator:
      'Conformance to required installation of duct tube (e.g. spacing, location and distance)',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-07',
    category: 'MINOR',
    indicator: 'Conformance to the required steel plate and lock',
    resultType: 'division',
  },
  {
    itemCode: '023',
    itemTitle: 'Reinforcing Steel Bars',
    subItemCode: 'IRWS-023-08',
    category: 'MINOR',
    indicator:
      'Conformance to the number of bundles of tendons and number of pieces of bundles of tendons',
    resultType: 'division',
  },
  // Reinforced Concrete Pipes
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-01',
    category: 'MAJOR',
    indicator:
      'Conformance to the required/approved tolerance for slope, alignment, elevation and dimensions',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-02',
    category: 'MAJOR',
    indicator: 'Conformance to in-placed materials',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-03',
    category: 'MINOR',
    indicator: 'No cracks, honeycombs, chippings of edges',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-04',
    category: 'MINOR',
    indicator: 'Compliance to joint mortar mixing proportion',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-05',
    category: 'MINOR',
    indicator: 'Sufficient collaring and flushing',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-06',
    category: 'MINOR',
    indicator:
      'Compliance to the required thickness, compaction and materials requirement of gravel bedding',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-07',
    category: 'MINOR',
    indicator:
      'Compliance to the required thickness and compaction of backfill',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-08',
    category: 'MINOR',
    indicator: 'Conformance to trenching requirements',
    resultType: 'division',
  },
  {
    itemCode: '024',
    itemTitle: 'Reinforced Concrete Pipes',
    subItemCode: 'IRWS-024-09',
    category: 'MINOR',
    indicator: 'Free from debris, siltation, etc.',
    resultType: 'division',
  },
  // Boulder Riprap
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-01',
    category: 'MAJOR',
    indicator: 'No through cracks',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-02',
    category: 'MAJOR',
    indicator:
      'Conformance to specifications (size, type, weight, etc. of boulders)',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-03',
    category: 'MAJOR',
    indicator: 'Sufficient grout/mortar',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-04',
    category: 'MAJOR',
    indicator: 'Observance to proper placing of stones/boulders',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-05',
    category: 'MAJOR',
    indicator:
      'Conformance to the approved/required tolerance for slope, alignment and thickness (exceeding allowable tolerance)',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-06',
    category: 'MAJOR',
    indicator:
      'Compliance to the specified compaction and preparation of bedding to the (gravel blanket and subgrade)',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-07',
    category: 'MAJOR',
    indicator: 'Compliance to design mix mortar',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-08',
    category: 'MAJOR',
    indicator: 'Provision of weep holes',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-01',
    category: 'MINOR',
    indicator: 'No cracks',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-04',
    category: 'MINOR',
    indicator: 'Observance to proper placing of stones/boulders',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-05',
    category: 'MINOR',
    indicator:
      'Conformance to the approved/required tolerance for slope, alignment and thickness (not exceeding the allowable tolerance)',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-08',
    category: 'MINOR',
    indicator: 'Provision of weep holes',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-09',
    category: 'MINOR',
    indicator: 'Sufficient stone/spall fillers',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-10',
    category: 'MINOR',
    indicator: 'Conformance to the required lapping requirements',
    resultType: 'division',
  },
  {
    itemCode: '025',
    itemTitle: 'Boulder Riprap',
    subItemCode: 'IRWS-025-11',
    category: 'MINOR',
    indicator: 'Conformance to specified curing of structure',
    resultType: 'division',
  },
  // Item 026 Gabion-type Riprap
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-01',
    category: 'MAJOR',
    indicator: 'No through cracks',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-02',
    category: 'MAJOR',
    indicator:
      'Conformance to specifications (size, type, weight, etc. of boulders)',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-03',
    category: 'MAJOR',
    indicator: 'Sufficient grout/mortar',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-04',
    category: 'MAJOR',
    indicator: 'Observance to proper placing of stones/boulders',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-05',
    category: 'MAJOR',
    indicator:
      'Conformance to the approved/required tolerance for slope, alignment and thickness (exceeding allowable tolerance)',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-06',
    category: 'MAJOR',
    indicator:
      'Compliance to the specified compaction and preparation of bedding to the (gravel blanket and subgrade)',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-07',
    category: 'MAJOR',
    indicator: 'Compliance to design mix mortar',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-08',
    category: 'MAJOR',
    indicator: 'Provision of weep holes',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-01',
    category: 'MINOR',
    indicator: 'No cracks',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-04',
    category: 'MINOR',
    indicator: 'Observance to proper placing of stones/boulders',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-05',
    category: 'MINOR',
    indicator:
      'Conformance to the approved/required tolerance for slope, alignment and thickness (not exceeding the allowable tolerance)',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-08',
    category: 'MINOR',
    indicator: 'Provision of weep holes',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-09',
    category: 'MINOR',
    indicator: 'Sufficient stone/spall fillers',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-10',
    category: 'MINOR',
    indicator: 'Conformance to the required lapping requirements',
    resultType: 'division',
  },
  {
    itemCode: '026',
    itemTitle: 'Gabion-type Riprap',
    subItemCode: 'IRWS-026-11',
    category: 'MINOR',
    indicator: 'Conformance to specified curing of structure',
    resultType: 'division',
  },
  // Item 027 Grouted Riprap
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-01',
    category: 'MAJOR',
    indicator: 'No through cracks',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-02',
    category: 'MAJOR',
    indicator:
      'Conformance to specifications (size, type, weight, etc. of boulders)',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-03',
    category: 'MAJOR',
    indicator: 'Sufficient grout/mortar',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-04',
    category: 'MAJOR',
    indicator: 'Observance to proper placing of stones/boulders',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-05',
    category: 'MAJOR',
    indicator:
      'Conformance to the approved/required tolerance for slope, alignment and thickness (exceeding allowable tolerance)',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-06',
    category: 'MAJOR',
    indicator:
      'Compliance to the specified compaction and preparation of bedding to the (gravel blanket and subgrade)',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-07',
    category: 'MAJOR',
    indicator: 'Compliance to design mix mortar',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-08',
    category: 'MAJOR',
    indicator: 'Provision of weep holes',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-01',
    category: 'MINOR',
    indicator: 'No cracks',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-04',
    category: 'MINOR',
    indicator: 'Observance to proper placing of stones/boulders',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-05',
    category: 'MINOR',
    indicator:
      'Conformance to the approved/required tolerance for slope, alignment and thickness (not exceeding the allowable tolerance)',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-08',
    category: 'MINOR',
    indicator: 'Provision of weep holes',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-09',
    category: 'MINOR',
    indicator: 'Sufficient stone/spall fillers',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-10',
    category: 'MINOR',
    indicator: 'Conformance to the required lapping requirements',
    resultType: 'division',
  },
  {
    itemCode: '027',
    itemTitle: 'Grouted Riprap',
    subItemCode: 'IRWS-027-11',
    category: 'MINOR',
    indicator: 'Conformance to specified curing of structure',
    resultType: 'division',
  },
  // Gravel Blanket
  {
    itemCode: '028',
    itemTitle: 'Gravel Blanket',
    subItemCode: 'IRWS-028-01',
    category: 'NONE',
    indicator: 'Conformance to lines, thickness as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '028',
    itemTitle: 'Gravel Blanket',
    subItemCode: 'IRWS-028-02',
    category: 'NONE',
    indicator: 'Conformance of in-placed materials',
    resultType: 'division',
  },
  {
    itemCode: '028',
    itemTitle: 'Gravel Blanket',
    subItemCode: 'IRWS-028-03',
    category: 'NONE',
    indicator: 'Provision of filter fabric, as required',
    resultType: 'division',
  },
  // Filter Drain
  {
    itemCode: '029',
    itemTitle: 'Filter Drain',
    subItemCode: 'IRWS-029-01',
    category: 'MAJOR',
    indicator:
      'Conformance to lines, grades, thickness as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '029',
    itemTitle: 'Filter Drain',
    subItemCode: 'IRWS-029-02',
    category: 'MAJOR',
    indicator: 'Compliance to specified construction methodology',
    resultType: 'division',
  },
  {
    itemCode: '029',
    itemTitle: 'Filter Drain',
    subItemCode: 'IRWS-029-03',
    category: 'MINOR',
    indicator: 'Compliance to specified compaction',
    resultType: 'division',
  },
  {
    itemCode: '029',
    itemTitle: 'Filter Drain',
    subItemCode: 'IRWS-029-04',
    category: 'MINOR',
    indicator: 'Provision of weepholes as per plans/specification',
    resultType: 'division',
  },
  {
    itemCode: '029',
    itemTitle: 'Filter Drain',
    subItemCode: 'IRWS-029-05',
    category: 'MINOR',
    indicator: 'Provision of filter and flap gate',
    resultType: 'division',
  },
  // Plain Concrete Drain Pipe
  {
    itemCode: '030',
    itemTitle: 'Plain Concrete Drain Pipe',
    subItemCode: 'IRWS-030-01',
    category: 'MAJOR',
    indicator: 'No through cracks',
    resultType: 'division',
  },
  {
    itemCode: '030',
    itemTitle: 'Plain Concrete Drain Pipe',
    subItemCode: 'IRWS-030-02',
    category: 'MAJOR',
    indicator:
      'Conformance to the required/approved tolerance for slope, alignment and elevation',
    resultType: 'division',
  },
  {
    itemCode: '030',
    itemTitle: 'Plain Concrete Drain Pipe',
    subItemCode: 'IRWS-030-01',
    category: 'MINOR',
    indicator: 'No cracks',
    resultType: 'division',
  },
  {
    itemCode: '030',
    itemTitle: 'Plain Concrete Drain Pipe',
    subItemCode: 'IRWS-030-03',
    category: 'MINOR',
    indicator: 'Compliance to joint mortar mixing proportions',
    resultType: 'division',
  },
  {
    itemCode: '030',
    itemTitle: 'Plain Concrete Drain Pipe',
    subItemCode: 'IRWS-030-04',
    category: 'MINOR',
    indicator: 'Sufficient collaring and flushing',
    resultType: 'division',
  },
  {
    itemCode: '030',
    itemTitle: 'Plain Concrete Drain Pipe',
    subItemCode: 'IRWS-030-05',
    category: 'MINOR',
    indicator:
      'Compliance to the required compaction of backfill and gravel bedding',
    resultType: 'division',
  },
  // Reinforced Concrete Piles
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-02',
    category: 'MAJOR',
    indicator:
      'Conformance to construction methodology (installation, location, and type)',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-03',
    category: 'MAJOR',
    indicator: 'Conformance to splicing requirements',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-04',
    category: 'MAJOR',
    indicator:
      'Conformance to the required length, width, thickness, and/or diameter',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-05',
    category: 'MAJOR',
    indicator: 'Provision of pile shoe',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-06',
    category: 'MAJOR',
    indicator: 'No cracks, honeycomb',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-07',
    category: 'MAJOR',
    indicator: 'Piles provided with gradation marks (driven or stockpile)',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-08',
    category: 'MAJOR',
    indicator:
      'Conformance to proper installation, e.g. conformance to required slope, embedment, alignment, plumbness (>20 mm/m), elevation, location (>150 mm) & spacing',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-08',
    category: 'MINOR',
    indicator:
      'Conformance to proper installation, e.g. conformance to required slope, embedment, alignment, plumbness (>20 mm/m), elevation, location (>150 mm) & spacing',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-09',
    category: 'MINOR',
    indicator: 'Conformance to specified curing on casted RC piles',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-10',
    category: 'MINOR',
    indicator: 'Conformance to casting length',
    resultType: 'division',
  },
  {
    itemCode: '031',
    itemTitle: 'Reinforced Concrete Piles',
    subItemCode: 'IRWS-031-11',
    category: 'MINOR',
    indicator: 'Conformance to required lifting procedures',
    resultType: 'division',
  },
  // Steel Sheet Piles
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans & specs',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-02',
    category: 'MAJOR',
    indicator:
      'Conformance to proper installation, e.g. conformance to required slope, embedment, alignment, plumbness (>20 mm/m), elevation, location (>150 mm)',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-03',
    category: 'MAJOR',
    indicator: 'Piles provided with gradation marks (driven or stockpile)',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-04',
    category: 'MAJOR',
    indicator: 'Conformance to the approved tolerances for dimensions',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-05',
    category: 'MAJOR',
    indicator: 'No corrosion on steel piles',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-06',
    category: 'MAJOR',
    indicator: 'Compliance to the required number of piles',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-02',
    category: 'MINOR',
    indicator:
      'Conformance to proper installation, e.g. conformance to required slope, embedment, alignment, plumbness (>20 mm/m), elevation, location (>150 mm)',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-05',
    category: 'MINOR',
    indicator: 'No presence of rust on steel sheet piles',
    resultType: 'division',
  },
  {
    itemCode: '032',
    itemTitle: 'Steel Sheet Piles',
    subItemCode: 'IRWS-032-07',
    category: 'MINOR',
    indicator: 'Compliance to the required splicing',
    resultType: 'division',
  },
  // Item 033 Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-01',
    category: 'MAJOR',
    indicator: 'Mounting and bearing surfaces accurately machined',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-02',
    category: 'MAJOR',
    indicator:
      'Installed equipment conformed accurately to the designed dimensions, free from defect in workmanship and materials according to the specified type and model',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-03',
    category: 'MAJOR',
    indicator:
      'Gates and lifting mechanism assembly installed in accordance to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-04',
    category: 'MINOR',
    indicator: 'Conformance to specified jointing/welding methods',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-05',
    category: 'MINOR',
    indicator:
      'Drain holes provided on all locations where entrapment of water can occur',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-06',
    category: 'MINOR',
    indicator:
      'Conformance to the specified painting for submerged steel, steel exposed to atmosphere and embedded steel',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-07',
    category: 'MINOR',
    indicator: 'Non-occurrence of leakage',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-08',
    category: 'MINOR',
    indicator: 'Operation and maintenance manual provided',
    resultType: 'division',
  },
  {
    itemCode: '033',
    itemTitle:
      'Steel Gates and Lifting Mechanism (steel gates, stoplog, lifting mechanism, embedded parts)',
    subItemCode: 'IRWS-033-09',
    category: 'MINOR',
    indicator: 'Surfaces clean and smooth, welded joints properly grinded',
    resultType: 'division',
  },
  // Steel Pipe manhole, Blow-Off valve and Manhole Cover
  {
    itemCode: '034',
    itemTitle: 'Steel Pipe manhole, Blow-Off valve and Manhole Cover',
    subItemCode: 'IRWS-034-01',
    category: 'MAJOR',
    indicator:
      'Installation drawings, operating, and maintenance instruction, illustrations and repair procedures submitted',
    resultType: 'division',
  },
  {
    itemCode: '034',
    itemTitle: 'Steel Pipe manhole, Blow-Off valve and Manhole Cover',
    subItemCode: 'IRWS-034-02',
    category: 'MAJOR',
    indicator:
      'Pipe fittings, manholes and cover, valve and accessories installed as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '034',
    itemTitle: 'Steel Pipe manhole, Blow-Off valve and Manhole Cover',
    subItemCode: 'IRWS-034-03',
    category: 'MINOR',
    indicator:
      'Anchor bolts set accurately to the grade and alignment as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '034',
    itemTitle: 'Steel Pipe manhole, Blow-Off valve and Manhole Cover',
    subItemCode: 'IRWS-034-04',
    category: 'MINOR',
    indicator: 'Extraneous foreign matter to be removed from the pipes',
    resultType: 'division',
  },
  {
    itemCode: '034',
    itemTitle: 'Steel Pipe manhole, Blow-Off valve and Manhole Cover',
    subItemCode: 'IRWS-034-05',
    category: 'MINOR',
    indicator: 'Conformance to the specified kind and method of painting',
    resultType: 'division',
  },
  // Miscellaneous Metal Works and Materials
  {
    itemCode: '035',
    itemTitle: 'Miscellaneous Metal Works and Materials',
    subItemCode: 'IRWS-035-01',
    category: 'MAJOR',
    indicator: 'Provision of block outs for installation of metal works',
    resultType: 'division',
  },
  {
    itemCode: '035',
    itemTitle: 'Miscellaneous Metal Works and Materials',
    subItemCode: 'IRWS-035-02',
    category: 'MAJOR',
    indicator:
      'Metal works and materials installed in accordance to the details shown in the drawings (alignment, position)',
    resultType: 'division',
  },
  {
    itemCode: '035',
    itemTitle: 'Miscellaneous Metal Works and Materials',
    subItemCode: 'IRWS-035-03',
    category: 'MINOR',
    indicator: 'Block outs were grouted after installation of metal works',
    resultType: 'division',
  },
  // Painting
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-01',
    category: 'NONE',
    indicator: 'Surface prepared according to specifications',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-02',
    category: 'NONE',
    indicator: 'Required neutralizers, etc. applied',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-03',
    category: 'NONE',
    indicator: 'Applied paint appropriate to the surface',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-04',
    category: 'NONE',
    indicator: 'Specified number of coats applied',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-05',
    category: 'NONE',
    indicator: 'Surface evenly painted, proper opacity',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-06',
    category: 'NONE',
    indicator: 'No discoloration and peeling off of paint',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-07',
    category: 'NONE',
    indicator: 'Paints conforms to specification/requirements',
    resultType: 'division',
  },
  {
    itemCode: '036',
    itemTitle: 'Painting',
    subItemCode: 'IRWS-036-08',
    category: 'NONE',
    indicator: 'Surface are properly applied with putty/patching compounds',
    resultType: 'division',
  },
  // Asphalt Concrete     Surfacing - Plant Mix
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans & specs',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-02',
    category: 'MAJOR',
    indicator:
      'Monitoring/checking of temperature mix prior to placing/spreading/compaction',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-03',
    category: 'MAJOR',
    indicator: 'Conformance to the temperature requirement',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-04',
    category: 'MAJOR',
    indicator: 'No alligator and longitudinal cracks',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-05',
    category: 'MAJOR',
    indicator:
      'Conformance to the approved/specified tolerance for thickness, width, length, slope and cross section (>10% deficient)',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-06',
    category: 'MAJOR',
    indicator: 'No bleeding on asphalt pavement (>1 sq.m)',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-07',
    category: 'MAJOR',
    indicator: 'No upheaval (severe and needs R/R)',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-08',
    category: 'MAJOR',
    indicator: 'No ravelling (severe and needs R/R)',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-04',
    category: 'MINOR',
    indicator: 'No temperature cracks',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-05',
    category: 'MINOR',
    indicator:
      'Conformance to the approved/specified tolerance for thickness, width, length, slope and cross section (<10% deficient)',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-06',
    category: 'MINOR',
    indicator: 'No bleeding on asphalt pavement (<1 sq.m)',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-07',
    category: 'MINOR',
    indicator: 'No upheaval',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-08',
    category: 'MINOR',
    indicator: 'No ravelling',
    resultType: 'division',
  },
  {
    itemCode: '037',
    itemTitle: 'Asphalt Concrete Surfacing - Plant Mix',
    subItemCode: 'IRWS-037-09',
    category: 'MINOR',
    indicator: 'Conformance to the required density',
    resultType: 'division',
  },
  // Pressure Relief Valve
  {
    itemCode: '038',
    itemTitle: 'Pressure Relief Valve',
    subItemCode: 'IRWS-038-01',
    category: 'MAJOR',
    indicator:
      'Installation of valves including accessories true to lines, grades, and places as indicated on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '038',
    itemTitle: 'Pressure Relief Valve',
    subItemCode: 'IRWS-038-02',
    category: 'MINOR',
    indicator:
      'Ball mechanism inserted into a designed size of pipe and installed at intervals as shown on the drawings',
    resultType: 'division',
  },
  {
    itemCode: '038',
    itemTitle: 'Pressure Relief Valve',
    subItemCode: 'IRWS-038-03',
    category: 'MINOR',
    indicator: 'Special locking device provided',
    resultType: 'division',
  },
  // Bio-Engineering for Erosion Control and Slope Stabilization
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-01',
    category: 'NONE',
    indicator:
      'Conformance to the required slope, line and grades as per plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-02',
    category: 'NONE',
    indicator: 'Conformance to proper methodology for surface preparation',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-03',
    category: 'NONE',
    indicator:
      'Plant, shrub, grass and tree species used to reinforce soil and stabilize slopes conforms to the approved variety/kind as per approved specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-04',
    category: 'NONE',
    indicator:
      'Method of propagation/planting of plant, shrub, grass and tree species conforms to specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-05',
    category: 'NONE',
    indicator:
      'Inert materials (biotextiles, biomats) used as temporary solutions for superficial lining and erosion protection during vegetation growth conforms to specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-06',
    category: 'NONE',
    indicator:
      'Inert materials {geomats(with fibers, continuous fibers, grids), geocells, gabions, reno mattresses, hexagonal wire mesh} used for erosion protection caused by impact of raindrops and rills or the flood action of rivers and channels conforms to specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-07',
    category: 'NONE',
    indicator:
      'Inert materials {gabions, geogrids (extruded, woven, bonded), hexagonal wire mesh, geotextiles (woven, nonwoven)} used for soil reinforcement/soil retaining conforms to specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-08',
    category: 'NONE',
    indicator:
      'Inert materials {gabions, geomats (continuous fibers, grids), geotextiles (woven, nonwoven)} used for drainage conforms to specifications',
    resultType: 'division',
  },
  {
    itemCode: '039',
    itemTitle: 'Bio-Engineering for Erosion Control and Slope Stabilization',
    subItemCode: 'IRWS-039-09',
    category: 'NONE',
    indicator:
      'Inert materials (double twist wire mesh) used for rockfall protection conforms to specifications',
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

export class Migration20261210090000_SeedCpesIrwsWorkmanshipFields extends Migration {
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
