import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — seeds the IRWS (WorkmanshipType.IRWS) workmanship fields into
 * cpes_workmanship_fields. Same rules as Migration20261210080000_SeedCpesHbwsWorkmanshipFields.
 *
 * Add one entry to FIELDS per sub-item and category. A row counts as already seeded when
 * a row with the same item_code, sub_item_code and category exists (the table's unique
 * key); it is then left as is, so edits made through the API are kept and running this
 * again changes nothing. While FIELDS is empty this migration does nothing.
 *
 * The unique key does not include workmanship_type, so give IRWS sub-items their own
 * codes (IRWS-...): an item code and sub-item code already used by HBWS would be skipped.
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
      'The entire right of way for irrigation structures borrow and stockfile area cleared of all vegetation, trees except those to be preserved',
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
      'Excavation true to lines, slopes and profiles as shown as the drawings',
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
    indicator: 'Steel pipes installed according to plans specifications',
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
      'Compacted embankment constructed true to lines, grades dimensions and prepared foundation',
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
      'Waste materials properly placed in waste disposal areas, leveled and slope to train',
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
    indicator: 'Proper removal  or rubbish, mud, loose materials',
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
      'Slop of hillside recompacted along with new embankment materials',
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
    indicator:
      'Undertaken according to plans, operations ( drilling, blasting)',
    resultType: 'division',
  },
  {
    itemCode: '016',
    itemTitle: 'Concrete Demolition Works',
    subItemCode: 'IRWS-016-02',
    category: 'NONE',
    indicator: 'Proper removal/disposal of demolished structured',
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
    // Same key as the cpes_workmanship_fields unique constraint: a sub-item code may
    // repeat within an item only with a different category.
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
        where w.item_code = v.item_code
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
