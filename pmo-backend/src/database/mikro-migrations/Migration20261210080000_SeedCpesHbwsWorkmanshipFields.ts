import { Migration } from '@mikro-orm/migrations';

/**
 * CPES — seeds the HBWS (WorkmanshipType.HBWS) workmanship fields into
 * cpes_workmanship_fields.
 *
 * Add one entry to FIELDS per sub-item and category. A row counts as already seeded when
 * an HBWS row with the same item_code, sub_item_code and category exists (the table's
 * unique key); it is then left as is, so edits made through the API are kept and running this
 * again changes nothing.
 *
 * category is MAJOR, MINOR or NONE (WorkmanshipCategory); leave it out for NONE. It needs
 * Migration20261210075000_CpesWorkmanshipFieldCategory, which adds the column, and
 * Migration20261210079500_CpesWorkmanshipFieldUniqueByType, which makes the unique key
 * (workmanship_type, item_code, sub_item_code, category).
 * indicator has no length limit (Migration20261210079000_CpesWorkmanshipFieldIndicatorText).
 *
 * FAC, ESH-100, ESH-200 and RDR rows are the general evaluation items listed with HBWS.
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

const WORKMANSHIP_TYPE = 'HBWS';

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
  // Item 100 — Clearing and Grubbing
  {
    itemCode: '100',
    itemTitle: 'Clearing and Grubbing',
    subItemCode: 'HBWS-100-02',
    category: 'NONE',
    indicator:
      'Conformance to the approved/specified tolerance for extent of clearing and grubbing work',
    resultType: 'division',
  },
  {
    itemCode: '101',
    itemTitle: 'Excavation',
    subItemCode: 'HBWS-101-01',
    category: 'NONE',
    indicator:
      'Conformance to the approved/specified tolerances for lines, grades, dimensions, elevations',
    resultType: 'division',
  },
  {
    itemCode: '101',
    itemTitle: 'Excavation',
    subItemCode: 'HBWS-101-02',
    category: 'NONE',
    indicator:
      'Conformance to the excavation support systems, e.g. angle repose, bracing, shoring, sheet piling',
    resultType: 'division',
  },
  {
    itemCode: '102',
    itemTitle: 'Fill',
    subItemCode: 'HBWS-102-01',
    category: 'NONE',
    indicator: 'Conformance of in-placed materials to plans and specifications',
    resultType: 'division',
  },
  {
    itemCode: '102',
    itemTitle: 'Fill',
    subItemCode: 'HBWS-102-02',
    category: 'NONE',
    indicator:
      'Conformance to the required thickness of fill or backfill per layer',
    resultType: 'division',
  },
  {
    itemCode: '102',
    itemTitle: 'Fill',
    subItemCode: 'HBWS-102-03',
    category: 'NONE',
    indicator: 'Conformance to the required density or degree of compaction',
    resultType: 'division',
  },
  {
    itemCode: '103',
    itemTitle: 'Soil Poisoning',
    subItemCode: 'HBWS-103-01',
    category: 'NONE',
    indicator:
      'Conformance to the specified concentration of soil poisoning solution',
    resultType: 'division',
  },
  {
    itemCode: '103',
    itemTitle: 'Soil Poisoning',
    subItemCode: 'HBWS-103-02',
    category: 'NONE',
    indicator: 'Conformance to the specified rate of application',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Structural Steel Works',
    subItemCode: 'HBWS-300-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans & specifications',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Structural Steel Works',
    subItemCode: 'HBWS-300-02',
    category: 'MAJOR',
    indicator:
      'Conformance to required fasteners, anchor bolts, bolts/nuts and washers (not provided)',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Structural Steel Works',
    subItemCode: 'HBWS-300-03',
    category: 'MAJOR',
    indicator: 'Free from corrosion and any other form of damages',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Structural Steel Works',
    subItemCode: 'HBWS-300-04',
    category: 'MINOR',
    indicator: 'Conformance to the specified type of welding',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Structural Steel Works',
    subItemCode: 'HBWS-300-05',
    category: 'MINOR',
    indicator:
      'Fasteners, anchor bolts, bolts/nuts & washers conforms to specified size, strength, etc.',
    resultType: 'division',
  },
  {
    itemCode: '300',
    itemTitle: 'Structural Steel Works',
    subItemCode: 'HBWS-300-06',
    category: 'MINOR',
    indicator: 'Installed according to plans',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-01',
    category: 'NONE',
    indicator:
      'Conformance to the required type of formworks in accordance with approved shop/working drawings',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-02',
    category: 'NONE',
    indicator: 'Forms coated with mould oil as required',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-03',
    category: 'NONE',
    indicator: 'Sufficient bracing/support provided',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-04',
    category: 'NONE',
    indicator: 'No loose knots, splits, cracks, etc.',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-05',
    category: 'NONE',
    indicator: 'Provision of required concrete or steel spacer',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-06',
    category: 'NONE',
    indicator: 'Conformance to dimensions, locations, plumbness, and alignment',
    resultType: 'division',
  },
  {
    itemCode: '301',
    itemTitle: 'Formworks',
    subItemCode: 'HBWS-301-07',
    category: 'NONE',
    indicator: 'No use of dilapidated/salvage forms (use more than 3x)',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-01',
    category: 'MAJOR',
    indicator: 'Conformance of in-placed materials to plans & specifications',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-02',
    category: 'MAJOR',
    indicator: 'Non-appearance of corrosion on steel reinforcement',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-02',
    category: 'MINOR',
    indicator: 'Non-appearance of corrosion on steel reinforcement',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-03',
    category: 'MINOR',
    indicator:
      'Conformance to approved bar cutting schedule, proper spacing, anchorage, adequate reinforcements',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-04',
    category: 'MINOR',
    indicator:
      'No sign of oil, paint and other deleterious materials on reinforcements',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-05',
    category: 'MINOR',
    indicator:
      'Conformance to jointing requirements, i.e. splicing, welding, etc.',
    resultType: 'division',
  },
  {
    itemCode: '302',
    itemTitle:
      'Reinforcing Steel Bars (including tendons for Pre/Post-Stressed concrete)',
    subItemCode: 'HBWS-302-06',
    category: 'MINOR',
    indicator: 'Conformance to proper bending of stirrups',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-01',
    category: 'MAJOR',
    indicator: 'No through cracks',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-02',
    category: 'MAJOR',
    indicator: 'No honeycomb (no exposed rebars/aggregates)',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-03',
    category: 'MAJOR',
    indicator: 'No sagging or bulging',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-04',
    category: 'MAJOR',
    indicator: 'Conformance to required quality or concrete mix',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-01',
    category: 'MINOR',
    indicator: 'No cracks',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-02',
    category: 'MINOR',
    indicator: 'No honeycomb',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-03',
    category: 'MINOR',
    indicator: 'No sagging or bulging',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-04',
    category: 'MINOR',
    indicator: 'Proper and adequate vibration',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    // TODO: same indicator as HBWS-303-03 MINOR; confirm the correct text.
    subItemCode: 'HBWS-303-05',
    category: 'MINOR',
    indicator: 'No sagging or bulging',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    // TODO: same indicator as HBWS-303-04 MINOR; confirm the correct text.
    subItemCode: 'HBWS-303-06',
    category: 'MINOR',
    indicator: 'Proper and adequate vibration',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-07',
    category: 'MINOR',
    indicator: 'Conformance to the finishing/plastering requirements',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-08',
    category: 'MINOR',
    indicator: 'No chipping off of concrete cover',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-09',
    category: 'MINOR',
    indicator: 'Conformance to the required concrete cover for rebars',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-10',
    category: 'MINOR',
    indicator:
      'Conformance to the batching, mixing, transporting, and discharge time requirements',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-11',
    category: 'MINOR',
    indicator:
      'Conformance to placing requirement that will not result segregation of aggregates, cold joints and misalignment',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-12',
    category: 'MINOR',
    indicator: 'Conformance to the jointing requirements',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-13',
    category: 'MINOR',
    indicator: 'Proper curing',
    resultType: 'division',
  },
  {
    itemCode: '303',
    itemTitle: 'Concrete Works',
    subItemCode: 'HBWS-303-14',
    category: 'MINOR',
    indicator:
      'Conformance to required dimensions, lines, grades/elevation, and location',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Masonry Works',
    subItemCode: 'HBWS-304-01',
    category: 'MAJOR',
    indicator: 'Conformance to required quality of CHB',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Masonry Works',
    subItemCode: 'HBWS-304-02',
    category: 'MAJOR',
    indicator: 'Conformance to required quality of mortar mix',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Masonry Works',
    subItemCode: 'HBWS-304-03',
    category: 'MINOR',
    indicator:
      'Conformance to specified tolerances for dimensions, location, plumbness and alignment',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Masonry Works',
    subItemCode: 'HBWS-304-04',
    category: 'MINOR',
    indicator: 'Proper spacing of horizontal and vertical bars',
    resultType: 'division',
  },
  {
    itemCode: '304',
    itemTitle: 'Masonry Works',
    subItemCode: 'HBWS-304-05',
    category: 'MINOR',
    indicator: 'Rebars used free from rust',
    resultType: 'division',
  },
  {
    itemCode: '305',
    itemTitle: 'Brick Wall',
    subItemCode: 'HBWS-305-01',
    category: 'MAJOR',
    indicator: 'Conformance to required quality of mortar mix',
    resultType: 'division',
  },
  {
    itemCode: '305',
    itemTitle: 'Brick Wall',
    subItemCode: 'HBWS-305-02',
    category: 'MINOR',
    indicator:
      'Conformance to specified tolerances for dimension, location, plumbness and alignment',
    resultType: 'division',
  },
  {
    itemCode: '305',
    itemTitle: 'Brick Wall',
    subItemCode: 'HBWS-305-03',
    category: 'MINOR',
    indicator: 'Proper spacing or horizontal and vertical bars',
    resultType: 'division',
  },
  {
    itemCode: '305',
    itemTitle: 'Brick Wall',
    subItemCode: 'HBWS-305-04',
    category: 'MINOR',
    indicator: 'Rebars used free from rust',
    resultType: 'division',
  },
  {
    itemCode: '400',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-400-01',
    category: 'NONE',
    indicator:
      'Installed tiles free from chipping, cracks or any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '400',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-400-02',
    category: 'NONE',
    indicator: 'Mortar/Grout consistency and color conform to specification',
    resultType: 'division',
  },
  {
    itemCode: '400',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-400-03',
    category: 'NONE',
    indicator:
      'Joints are perfectly aligned and consistent with skirting and wall tiles',
    resultType: 'division',
  },
  {
    itemCode: '400',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-400-04',
    category: 'NONE',
    indicator: 'Tiles are evenly placed/laid',
    resultType: 'division',
  },
  {
    itemCode: '400',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-400-05',
    category: 'NONE',
    indicator: 'Tiles in wet areas sloped down drain',
    resultType: 'division',
  },
  {
    itemCode: '400',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-400-06',
    category: 'NONE',
    indicator: 'Tiles are properly bonded to floor',
    resultType: 'division',
  },
  {
    itemCode: '401',
    itemTitle: 'Carpet',
    subItemCode: 'HBWS-401-01',
    category: 'NONE',
    indicator: 'Evenly stretched and of even surface',
    resultType: 'division',
  },
  {
    itemCode: '401',
    itemTitle: 'Carpet',
    subItemCode: 'HBWS-401-02',
    category: 'NONE',
    indicator: 'Properly anchored at all edges',
    resultType: 'division',
  },
  {
    itemCode: '401',
    itemTitle: 'Carpet',
    subItemCode: 'HBWS-401-03',
    category: 'NONE',
    indicator: 'Provided with underlayment',
    resultType: 'division',
  },
  {
    itemCode: '401',
    itemTitle: 'Carpet',
    subItemCode: 'HBWS-401-04',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '401',
    itemTitle: 'Carpet',
    subItemCode: 'HBWS-401-05',
    category: 'NONE',
    indicator: 'Materials conform to specification as per plan',
    resultType: 'division',
  },
  {
    itemCode: '402',
    itemTitle: 'Wood Parquet',
    subItemCode: 'HBWS-402-01',
    category: 'NONE',
    indicator: 'Conforms to designed layout',
    resultType: 'division',
  },
  {
    itemCode: '402',
    itemTitle: 'Wood Parquet',
    subItemCode: 'HBWS-402-02',
    category: 'NONE',
    indicator: 'Even surfaces',
    resultType: 'division',
  },
  {
    itemCode: '402',
    itemTitle: 'Wood Parquet',
    subItemCode: 'HBWS-402-03',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '402',
    itemTitle: 'Wood Parquet',
    subItemCode: 'HBWS-402-04',
    category: 'NONE',
    indicator: 'Adhesive conforms to specification',
    resultType: 'division',
  },
  {
    itemCode: '402',
    itemTitle: 'Wood Parquet',
    subItemCode: 'HBWS-402-05',
    category: 'NONE',
    indicator: 'Parquet properly bonded to floor',
    resultType: 'division',
  },
  {
    itemCode: '403',
    itemTitle: 'Trowelled',
    subItemCode: 'HBWS-403-01',
    category: 'NONE',
    indicator: 'Smooth and even floor finish',
    resultType: 'division',
  },
  {
    itemCode: '403',
    itemTitle: 'Trowelled',
    subItemCode: 'HBWS-403-02',
    category: 'NONE',
    indicator: 'No temperature cracks',
    resultType: 'division',
  },
  {
    itemCode: '403',
    itemTitle: 'Trowelled',
    subItemCode: 'HBWS-403-03',
    category: 'NONE',
    indicator: 'No sign of deflection/settlement',
    resultType: 'division',
  },
  {
    itemCode: '404',
    itemTitle: 'Pebble Wash-out',
    subItemCode: 'HBWS-404-01',
    category: 'NONE',
    indicator: 'Installed pebbles are evenly distributed',
    resultType: 'division',
  },
  {
    itemCode: '404',
    itemTitle: 'Pebble Wash-out',
    subItemCode: 'HBWS-404-02',
    category: 'NONE',
    indicator: 'No temperature cracks',
    resultType: 'division',
  },
  {
    itemCode: '404',
    itemTitle: 'Pebble Wash-out',
    subItemCode: 'HBWS-404-03',
    category: 'NONE',
    indicator: 'Installed pebbles surface are thoroughly clean from cement',
    resultType: 'division',
  },
  {
    itemCode: '405',
    itemTitle: 'Water Proofing',
    subItemCode: 'HBWS-405-01',
    category: 'NONE',
    indicator: 'Conforms to specified method of application',
    resultType: 'division',
  },
  {
    itemCode: '405',
    itemTitle: 'Water Proofing',
    subItemCode: 'HBWS-405-02',
    category: 'NONE',
    indicator: 'Conforms to number of coats/layers required',
    resultType: 'division',
  },
  {
    itemCode: '405',
    itemTitle: 'Water Proofing',
    subItemCode: 'HBWS-405-03',
    category: 'NONE',
    indicator: 'Passed required lead test',
    resultType: 'division',
  },
  {
    itemCode: '405',
    itemTitle: 'Water Proofing',
    subItemCode: 'HBWS-405-04',
    category: 'NONE',
    indicator:
      'Conformance to the required materials specifications as per plan',
    resultType: 'division',
  },
  //     Wall Finished Workmanship
  {
    itemCode: '500',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-500-01',
    category: 'NONE',
    indicator:
      'Installed tiles free from chipping, cracks or any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '500',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-500-02',
    category: 'NONE',
    indicator:
      'Joints are perfectly aligned and consistent with skirting and floor tiles',
    resultType: 'division',
  },
  {
    itemCode: '500',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-500-03',
    category: 'NONE',
    indicator: 'Tiles are evenly placed/laid',
    resultType: 'division',
  },
  {
    itemCode: '500',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-500-04',
    category: 'NONE',
    indicator: 'Installed tiles are true to alignment',
    resultType: 'division',
  },
  {
    itemCode: '500',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-500-05',
    category: 'NONE',
    indicator:
      'Mortar/grout/adhesive consistency and color conform to specification',
    resultType: 'division',
  },
  {
    itemCode: '500',
    itemTitle: 'Tiled Finish',
    subItemCode: 'HBWS-500-06',
    category: 'NONE',
    indicator: 'Tiles properly bonded to wall',
    resultType: 'division',
  },
  // Wall Paper
  {
    itemCode: '501',
    itemTitle: 'Wall Paper',
    subItemCode: 'HBWS-501-01',
    category: 'NONE',
    indicator: 'Smooth and evenly pasted',
    resultType: 'division',
  },
  {
    itemCode: '501',
    itemTitle: 'Wall Paper',
    subItemCode: 'HBWS-501-02',
    category: 'NONE',
    indicator: 'Free from scratches, stains, etc.',
    resultType: 'division',
  },
  {
    itemCode: '502',
    itemTitle: 'Plaster Finish',
    subItemCode: 'HBWS-502-01',
    category: 'NONE',
    indicator: 'Conformance to designed mixture of plastering materials',
    resultType: 'division',
  },
  {
    itemCode: '502',
    itemTitle: 'Plaster Finish',
    subItemCode: 'HBWS-502-02',
    category: 'NONE',
    indicator:
      'Conformance to specified method of application and thickness of plastering',
    resultType: 'division',
  },
  {
    itemCode: '502',
    itemTitle: 'Plaster Finish',
    subItemCode: 'HBWS-502-03',
    category: 'NONE',
    indicator: 'True to alignment',
    resultType: 'division',
  },
  {
    itemCode: '502',
    itemTitle: 'Plaster Finish',
    subItemCode: 'HBWS-502-04',
    category: 'NONE',
    indicator:
      'Free from any form of damages e.g. cracks, peeled-off plaster finish',
    resultType: 'division',
  },
  // Cladding
  {
    itemCode: '503',
    itemTitle: 'Cladding',
    subItemCode: 'HBWS-503-01',
    category: 'NONE',
    indicator: 'Panels properly anchored',
    resultType: 'division',
  },
  {
    itemCode: '503',
    itemTitle: 'Cladding',
    subItemCode: 'HBWS-503-02',
    category: 'NONE',
    indicator: 'True to alignment, plumbness',
    resultType: 'division',
  },
  {
    itemCode: '503',
    itemTitle: 'Cladding',
    subItemCode: 'HBWS-503-03',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '503',
    itemTitle: 'Cladding',
    subItemCode: 'HBWS-503-04',
    category: 'NONE',
    indicator: 'Panels conforms to construction procedure',
    resultType: 'division',
  },
  // Wall Paint
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-01',
    category: 'NONE',
    indicator: 'Surface prepared according to specification',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-02',
    category: 'NONE',
    indicator: 'Required neutralizers, etc. applied',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-03',
    category: 'NONE',
    indicator: 'Applied paint appropriate to the surface',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-04',
    category: 'NONE',
    indicator: 'Specified number of coats applied',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-05',
    category: 'NONE',
    indicator: 'Surfaces evenly painted, proper opacity',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-06',
    category: 'NONE',
    indicator: 'No discoloration and peeling-off of paint',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-07',
    category: 'NONE',
    indicator: 'Paints conform to specification/requirements',
    resultType: 'division',
  },
  {
    itemCode: '504',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-504-08',
    category: 'NONE',
    indicator: 'Surface are properly applied with putty/patching compound',
    resultType: 'division',
  },
  // Ceiling Works
  {
    itemCode: '600',
    itemTitle: 'Suspension',
    subItemCode: 'HBWS-600-01',
    category: 'NONE',
    indicator:
      'Conformance to the specified spacing and length of hangers, clips, and joists.',
    resultType: 'division',
  },
  {
    itemCode: '600',
    itemTitle: 'Suspension',
    subItemCode: 'HBWS-600-02',
    category: 'NONE',
    indicator: 'Installed hangers are properly anchored and firm.',
    resultType: 'division',
  },
  {
    itemCode: '600',
    itemTitle: 'Suspension',
    subItemCode: 'HBWS-600-03',
    category: 'NONE',
    indicator:
      'True to alignment and elevation in conformance to the approved specified tolerance',
    resultType: 'division',
  },
  {
    itemCode: '600',
    itemTitle: 'Suspension',
    subItemCode: 'HBWS-600-04',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  // Ceiling Board
  {
    itemCode: '601',
    itemTitle: 'Ceiling Board',
    subItemCode: 'HBWS-601-01',
    category: 'NONE',
    indicator: 'Materials free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '601',
    itemTitle: 'Ceiling Board',
    subItemCode: 'HBWS-601-02',
    category: 'NONE',
    indicator: 'Smooth surface and true to elevation and alignment',
    resultType: 'division',
  },
  {
    itemCode: '601',
    itemTitle: 'Ceiling Board',
    subItemCode: 'HBWS-601-03',
    category: 'NONE',
    indicator: 'Location of holes for utilities conforms to plans',
    resultType: 'division',
  },
  {
    itemCode: '601',
    itemTitle: 'Ceiling Board',
    subItemCode: 'HBWS-601-04',
    category: 'NONE',
    indicator: 'Ceiling boards are properly fastened',
    resultType: 'division',
  },
  // Moulding
  {
    itemCode: '602',
    itemTitle: 'Moulding',
    subItemCode: 'HBWS-602-01',
    category: 'NONE',
    indicator: 'True to elevation and alignment',
    resultType: 'division',
  },
  {
    itemCode: '602',
    itemTitle: 'Moulding',
    subItemCode: 'HBWS-602-02',
    category: 'NONE',
    indicator: 'Installed materials are free from any form of damages',
    resultType: 'division',
  },
  // Ceiling Paint
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-01',
    category: 'NONE',
    indicator: 'Surface prepared according to specification',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-02',
    category: 'NONE',
    indicator: 'Required neutralizers applied',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-03',
    category: 'NONE',
    indicator: 'Applied paint appropriate to the surface',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-04',
    category: 'NONE',
    indicator: 'Specified number of coats applied',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-05',
    category: 'NONE',
    indicator: 'Surfaces evenly painted, proper opacity',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-06',
    category: 'NONE',
    indicator: 'No discoloration and peeling-off of paint',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-07',
    category: 'NONE',
    indicator: 'Surface are evenly applied with putty/patching compound',
    resultType: 'division',
  },
  {
    itemCode: '603',
    itemTitle: 'Ceiling Paint',
    subItemCode: 'HBWS-603-08',
    category: 'NONE',
    indicator: 'Paint conform to the requirements',
    resultType: 'division',
  },
  // Roofing System
  {
    itemCode: '604',
    itemTitle: 'Frames',
    subItemCode: 'HBWS-604-01',
    category: 'NONE',
    indicator:
      'Conformance to the required size, spacing, slope, anchorage, etc.',
    resultType: 'division',
  },
  {
    itemCode: '604',
    itemTitle: 'Frames',
    subItemCode: 'HBWS-604-02',
    category: 'NONE',
    indicator: 'Free from any form of damage',
    resultType: 'division',
  },
  {
    itemCode: '604',
    itemTitle: 'Frames',
    subItemCode: 'HBWS-604-03',
    category: 'NONE',
    indicator: 'Cleats are properly provided',
    resultType: 'division',
  },
  // Sheets
  {
    itemCode: '605',
    itemTitle: 'Sheets',
    subItemCode: 'HBWS-605-01',
    category: 'NONE',
    indicator: 'Conformance to the specified gauge, length, etc.',
    resultType: 'division',
  },
  {
    itemCode: '605',
    itemTitle: 'Sheets',
    subItemCode: 'HBWS-605-02',
    category: 'NONE',
    indicator:
      'Conformance to the specified overlapping, sealing, of joints, fastening',
    resultType: 'division',
  },
  {
    itemCode: '605',
    itemTitle: 'Sheets',
    subItemCode: 'HBWS-605-03',
    category: 'NONE',
    indicator:
      'Installation of the flashing, gutters, ridge rolls, downspouts, etc. according to plans',
    resultType: 'division',
  },
  {
    itemCode: '605',
    itemTitle: 'Sheets',
    subItemCode: 'HBWS-605-04',
    category: 'NONE',
    indicator: 'Non-occurrence of leaks',
    resultType: 'division',
  },
  {
    itemCode: '605',
    itemTitle: 'Sheets',
    subItemCode: 'HBWS-605-05',
    category: 'NONE',
    indicator: 'Free from any form of damage',
    resultType: 'division',
  },
  // Tiles
  {
    itemCode: '606',
    itemTitle: 'Tiles',
    subItemCode: 'HBWS-606-01',
    category: 'NONE',
    indicator: 'Conformance to the specified method of installation',
    resultType: 'division',
  },
  {
    itemCode: '606',
    itemTitle: 'Tiles',
    subItemCode: 'HBWS-606-02',
    category: 'NONE',
    indicator: 'Non-occurrence of leaks',
    resultType: 'division',
  },
  {
    itemCode: '606',
    itemTitle: 'Tiles',
    subItemCode: 'HBWS-606-03',
    category: 'NONE',
    indicator: 'Free from any form of damage',
    resultType: 'division',
  },
  // Roofing Paint
  {
    itemCode: '607',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-607-01',
    category: 'NONE',
    indicator: 'Surface prepared according to specifications',
    resultType: 'division',
  },
  {
    itemCode: '607',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-607-02',
    category: 'NONE',
    indicator: 'Specified number of coats applied',
    resultType: 'division',
  },
  {
    itemCode: '607',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-607-03',
    category: 'NONE',
    indicator: 'Evenly painted of coats applied',
    resultType: 'division',
  },
  {
    itemCode: '607',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-607-04',
    category: 'NONE',
    indicator: 'No discoloration and peeling-off of paint',
    resultType: 'division',
  },
  {
    itemCode: '607',
    itemTitle: 'Painting',
    subItemCode: 'HBWS-607-05',
    category: 'NONE',
    indicator: 'Paints conforms to requirements',
    resultType: 'division',
  },
  // Doors, Windows, and railings
  {
    itemCode: '700',
    itemTitle: 'Doors',
    subItemCode: 'HBWS-700-01',
    category: 'NONE',
    indicator:
      'True to alignment, plumbness in conformance to the approved/specified tolerance',
    resultType: 'division',
  },
  {
    itemCode: '700',
    itemTitle: 'Doors',
    subItemCode: 'HBWS-700-02',
    category: 'NONE',
    indicator: 'Doors are well fitted to the door frames',
    resultType: 'division',
  },
  {
    itemCode: '700',
    itemTitle: 'Doors',
    subItemCode: 'HBWS-700-03',
    category: 'NONE',
    indicator:
      'Door accessories installed according to plans, e.g. locksets, door closers, hinges, door stoppers.',
    resultType: 'division',
  },
  {
    itemCode: '700',
    itemTitle: 'Doors',
    subItemCode: 'HBWS-700-04',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '700',
    itemTitle: 'Doors',
    subItemCode: 'HBWS-700-05',
    category: 'NONE',
    indicator:
      'Doors conforms to specification requirements e.g. panel, door, flush door polyvinyl, steel doors, etc.',
    resultType: 'division',
  },
  // Windows
  {
    itemCode: '701',
    itemTitle: 'Windows',
    subItemCode: 'HBWS-701-01',
    category: 'NONE',
    indicator:
      'True to alignment and elevation in conformance to the approved/specified tolerance',
    resultType: 'division',
  },
  {
    itemCode: '701',
    itemTitle: 'Windows',
    subItemCode: 'HBWS-701-02',
    category: 'NONE',
    indicator: 'Windows are well fitted to the windows frames',
    resultType: 'division',
  },
  {
    itemCode: '701',
    itemTitle: 'Windows',
    subItemCode: 'HBWS-701-03',
    category: 'NONE',
    indicator:
      'Window accessories installed according to plans, e.g. handles, seals, glazing for glass windows, etc.',
    resultType: 'division',
  },
  {
    itemCode: '701',
    itemTitle: 'Windows',
    subItemCode: 'HBWS-701-04',
    category: 'NONE',
    indicator: 'Free from any form of damage',
    resultType: 'division',
  },
  {
    itemCode: '701',
    itemTitle: 'Windows',
    subItemCode: 'HBWS-701-05',
    category: 'NONE',
    indicator:
      'Windows conforms to specification requirements e.g. sliding, jalousies (glass & wooded) steel casement windows',
    resultType: 'division',
  },
  // 702 Railings
  {
    itemCode: '702',
    itemTitle: 'Railings',
    subItemCode: 'HBWS-702-01',
    category: 'NONE',
    indicator: 'Installed according to plans',
    resultType: 'division',
  },
  {
    itemCode: '702',
    itemTitle: 'Railings',
    subItemCode: 'HBWS-702-02',
    category: 'NONE',
    indicator: 'Free from dents, scratches, or any form of damage',
    resultType: 'division',
  },
  {
    itemCode: '702',
    itemTitle: 'Railings',
    subItemCode: 'HBWS-702-03',
    category: 'NONE',
    indicator: 'Bends and curves are smooth',
    resultType: 'division',
  },
  {
    itemCode: '702',
    itemTitle: 'Railings',
    subItemCode: 'HBWS-702-04',
    category: 'NONE',
    indicator:
      'Conforms to approved tolerance size, dimension, height and type e.g. concrete, steel, stainless, aluminum, etc.',
    resultType: 'division',
  },
  // Plumbing and Sanitary
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-01',
    category: 'NONE',
    indicator:
      'Pipes installed according to plans, e.g. slope, alignment, location, bracing/supports.',
    resultType: 'division',
  },
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-02',
    category: 'NONE',
    indicator: 'Conducted and passed the required leak test',
    resultType: 'division',
  },
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-03',
    category: 'NONE',
    indicator: 'Pipes not clogged',
    resultType: 'division',
  },
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-04',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-05',
    category: 'NONE',
    indicator:
      'Fixtures and accessories installed according to plans e.g. height, alignment, location',
    resultType: 'division',
  },
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-06',
    category: 'NONE',
    indicator: 'Adhesive conform to specification',
    resultType: 'division',
  },
  {
    itemCode: '800',
    itemTitle: 'Plumbing',
    subItemCode: 'HBWS-800-07',
    category: 'NONE',
    indicator: 'Water closet, lavatory conform to specification.',
    resultType: 'division',
  },
  {
    itemCode: '801',
    itemTitle: 'Sanitary',
    subItemCode: 'HBWS-801-01',
    category: 'NONE',
    indicator:
      'Pipes installed according to plans, e.g. slope, alignment, location, bracings/support',
    resultType: 'division',
  },
  {
    itemCode: '801',
    itemTitle: 'Sanitary',
    subItemCode: 'HBWS-801-02',
    category: 'NONE',
    indicator: 'Conducted and passed the required pressure/leak test',
    resultType: 'division',
  },
  {
    itemCode: '801',
    itemTitle: 'Sanitary',
    subItemCode: 'HBWS-801-03',
    category: 'NONE',
    indicator: 'Pipes not clogged',
    resultType: 'division',
  },
  {
    itemCode: '801',
    itemTitle: 'Sanitary',
    subItemCode: 'HBWS-801-04',
    category: 'NONE',
    indicator: 'Free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '801',
    itemTitle: 'Sanitary',
    subItemCode: 'HBWS-801-05',
    category: 'NONE',
    indicator:
      'Fixtures and accessories installed according to plans, e.g. height, alignment, location',
    resultType: 'division',
  },
  {
    itemCode: '801',
    itemTitle: 'Sanitary',
    subItemCode: 'HBWS-801-06',
    category: 'NONE',
    indicator: 'Adhesive conforms to specification',
    resultType: 'division',
  },
  // Electrical Works
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-01',
    category: 'NONE',
    indicator:
      'Pipes installed according to plans and laid out according to approved construction drawings',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-02',
    category: 'NONE',
    indicator:
      'Pipes, hangers, boxes, gutters, cable trays properly installed and painted, sharp edges of pipes removed',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-03',
    category: 'NONE',
    indicator: 'Pipes properly bended',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-04',
    category: 'NONE',
    indicator: 'Allowable number of wires in a pipe properly observed',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-05',
    category: 'NONE',
    indicator:
      'Splicing and connection provided with adequate rubber and pvc tapes',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-06',
    category: 'NONE',
    indicator: 'Adequate length of wire provided for termination and splicing',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-07',
    category: 'NONE',
    indicator: 'Wire color coding complied and observed',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-08',
    category: 'NONE',
    indicator: 'Wire insulation not damaged during pulling',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-09',
    category: 'NONE',
    indicator:
      'Adequate number, correct size and gauge of pull boxes installed and properly covered',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-10',
    category: 'NONE',
    indicator: 'Boxes and enclosures provided according to intended purpose',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-11',
    category: 'NONE',
    indicator: 'Fittings and accessories provided and properly installed',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-12',
    category: 'NONE',
    indicator: 'Block-outs and sleeves provided and properly secured',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-13',
    category: 'NONE',
    indicator: 'Cable ties provided',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-14',
    category: 'NONE',
    indicator:
      'Blank covers provided for outlets and switches that are not utilized',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-15',
    category: 'NONE',
    indicator: 'Use tools and equipment properly observed',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-16',
    category: 'NONE',
    indicator:
      'Lighting fixtures, panel boards, circuit breakers, etc. properly installed and free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-17',
    category: 'NONE',
    indicator: 'Megger, clamp, phase sequence tests and load test conducted',
    resultType: 'division',
  },
  {
    itemCode: '802',
    itemTitle: 'Electrical Works',
    subItemCode: 'HBWS-802-18',
    category: 'NONE',
    indicator: 'Show drawings, as-built plan maintained',
    resultType: 'division',
  },
  // Mechanical Works
  {
    itemCode: '900',
    itemTitle: 'Generator Set',
    subItemCode: 'HBWS-900-01',
    category: 'NONE',
    indicator:
      'Installation of auxiliary, piping and control panel according to plans',
    resultType: 'division',
  },
  {
    itemCode: '900',
    itemTitle: 'Generator Set',
    subItemCode: 'HBWS-900-02',
    category: 'NONE',
    indicator: 'Installed materials free from any form of damages',
    resultType: 'division',
  },
  {
    itemCode: '900',
    itemTitle: 'Generator Set',
    subItemCode: 'HBWS-900-03',
    category: 'NONE',
    indicator: 'Pipes sufficiently braced',
    resultType: 'division',
  },
  {
    itemCode: '900',
    itemTitle: 'Generator Set',
    subItemCode: 'HBWS-900-04',
    category: 'NONE',
    indicator: 'Passed the required test',
    resultType: 'division',
  },
  // Air-conditioning System
  {
    itemCode: '901',
    itemTitle: 'Air-conditioning System',
    subItemCode: 'HBWS-901-01',
    category: 'NONE',
    indicator:
      'Air-conditioning units, transfer fans, pipes, ducts, condensers, installed according to plans',
    resultType: 'division',
  },
  {
    itemCode: '901',
    itemTitle: 'Air-conditioning System',
    subItemCode: 'HBWS-901-02',
    category: 'NONE',
    indicator:
      'Jointing of pipes and ducts conform to specified jointing system',
    resultType: 'division',
  },
  {
    itemCode: '901',
    itemTitle: 'Air-conditioning System',
    subItemCode: 'HBWS-901-03',
    category: 'NONE',
    indicator: 'Pipes and ducts free from leaks',
    resultType: 'division',
  },
  {
    itemCode: '901',
    itemTitle: 'Air-conditioning System',
    subItemCode: 'HBWS-901-04',
    category: 'NONE',
    indicator: 'Pipes and ducts sufficiently braced/supported',
    resultType: 'division',
  },
  {
    itemCode: '901',
    itemTitle: 'Air-conditioning System',
    subItemCode: 'HBWS-901-05',
    category: 'NONE',
    indicator: 'Installed materials free from any form of damage',
    resultType: 'division',
  },
  {
    itemCode: '901',
    itemTitle: 'Air-conditioning System',
    subItemCode: 'HBWS-901-06',
    category: 'NONE',
    indicator: 'Conducted and passed required tests',
    resultType: 'division',
  },

  // Elevators
  {
    itemCode: '902',
    itemTitle: 'Elevators',
    subItemCode: 'HBWS-902-01',
    category: 'NONE',
    indicator: 'Installed according to plans',
    resultType: 'division',
  },
  {
    itemCode: '902',
    itemTitle: 'Elevators',
    subItemCode: 'HBWS-902-02',
    category: 'NONE',
    indicator:
      'Installed cables, pulleys, rails, tracks and bearings free from any form of damage',
    resultType: 'division',
  },
  {
    itemCode: '902',
    itemTitle: 'Elevators',
    subItemCode: 'HBWS-902-03',
    category: 'NONE',
    indicator: 'Smooth riding operation',
    resultType: 'division',
  },
  // Sewer and Drainage
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-01',
    category: 'NONE',
    indicator:
      'Bedding and backfill materials compacted to the required density',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-02',
    category: 'NONE',
    indicator: 'Proper jointing of pipes',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-03',
    category: 'NONE',
    indicator:
      'Mortar for jointing of reinforced concrete culvert pipes conforms to specified mixture type',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-04',
    category: 'NONE',
    indicator: 'Adequate collaring of reinforced concrete culvert pipes',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-05',
    category: 'NONE',
    indicator:
      'Conformance for the approved/specified tolerance for the elevation slope and alignment',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-06',
    category: 'NONE',
    indicator: 'Cracks, honeycomb, chipping-off within specified tolerances',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-07',
    category: 'NONE',
    indicator: 'Sufficient collaring & flushing',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-08',
    category: 'NONE',
    indicator: 'Conformance to the approved quality of concrete mix',
    resultType: 'division',
  },
  {
    itemCode: '903',
    itemTitle: 'Pipe Culvert and Storm Drain',
    subItemCode: 'HBWS-903-09',
    category: 'NONE',
    indicator: 'Spacing and sizes of rebars conform to specification',
    resultType: 'division',
  },
  // Manholes, Inlets and Catch Basin
  {
    itemCode: '904',
    itemTitle: 'Manholes, Inlets and Catch Basin',
    subItemCode: 'HBWS-904-01',
    category: 'NONE',
    indicator:
      'Conformance to approved/specified tolerances for dimensions, elevations',
    resultType: 'division',
  },
  {
    itemCode: '904',
    itemTitle: 'Manholes, Inlets and Catch Basin',
    subItemCode: 'HBWS-904-02',
    category: 'NONE',
    indicator:
      'Covers and gratings well fitted and can easily be opened during maintenance work',
    resultType: 'division',
  },
  {
    itemCode: '904',
    itemTitle: 'Manholes, Inlets and Catch Basin',
    subItemCode: 'HBWS-904-03',
    category: 'NONE',
    indicator: 'Honeycomb, cracks, spalling, etc. within specified tolerance',
    resultType: 'division',
  },
  {
    itemCode: '904',
    itemTitle: 'Manholes, Inlets and Catch Basin',
    subItemCode: 'HBWS-904-04',
    category: 'NONE',
    indicator: 'Conformance to approved quality of concrete mix',
    resultType: 'division',
  },
  {
    itemCode: '904',
    itemTitle: 'Manholes, Inlets and Catch Basin',
    subItemCode: 'HBWS-904-05',
    category: 'NONE',
    indicator: 'Spacing and sizes of rebars conform to specification',
    resultType: 'division',
  },
  // Fencing Gates
  {
    itemCode: '905',
    itemTitle: 'Fencing Gates',
    subItemCode: 'HBWS-905-01',
    category: 'NONE',
    indicator:
      'Conformance to the approved/specified tolerance for alignment dimension and elevation',
    resultType: 'division',
  },
  {
    itemCode: '905',
    itemTitle: 'Fencing Gates',
    subItemCode: 'HBWS-905-02',
    category: 'NONE',
    indicator: 'Installed according to plans and specifications',
    resultType: 'division',
  },
  // Facilities
  {
    itemCode: 'FAC',
    itemTitle: 'Facilities',
    subItemCode: 'FAC-01',
    category: 'NONE',
    indicator:
      'Adequate and efficient testing equipment were set-up prior to actual start of the project',
    resultType: 'boolean',
  },
  {
    itemCode: 'FAC',
    itemTitle: 'Facilities',
    subItemCode: 'FAC-02',
    category: 'NONE',
    indicator:
      'Adequate and efficient surveying equipment were set-up prior to actual start of the project',
    resultType: 'boolean',
  },
  {
    itemCode: 'FAC',
    itemTitle: 'Facilities',
    subItemCode: 'FAC-03',
    category: 'NONE',
    indicator: 'Adequate transportation facilities were provided',
    resultType: 'boolean',
  },
  {
    itemCode: 'FAC',
    itemTitle: 'Facilities',
    subItemCode: 'FAC-04',
    category: 'NONE',
    indicator:
      'Provision and maintenance of signboards, camp facilities and/or field and on-site office facilities.',
    resultType: 'boolean',
  },
  {
    itemCode: 'FAC',
    itemTitle: 'Facilities',
    subItemCode: 'FAC-05',
    category: 'NONE',
    indicator:
      'Provision of appliances, utensils and other items or may be required in the contract',
    resultType: 'boolean',
  },
  // Environmental, safety, and health
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-01',
    category: 'NONE',
    indicator:
      'Provides Materials Recovery Facility (MRF) for the collection and segregation of solid waste materials as approved by the agency.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-02',
    category: 'NONE',
    indicator:
      'Waste materials are properly segregated, collected, stored and transported to approved dumps/disposal area to include mud control into street and cement. Washing of rejected concrete not into ground.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-03',
    category: 'NONE',
    indicator: 'Proper disposal of rejected materials to include fuel and oil',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-04',
    category: 'NONE',
    indicator: 'Evidence of dust, mud and noise level control',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-05',
    category: 'NONE',
    indicator:
      'Provision of results of emission test of all equipment deployed on site.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-06',
    category: 'NONE',
    indicator:
      'Use of energy reduction facilities such as solar powered site office, high EER rating of airconditioning unit etc.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-07',
    category: 'NONE',
    indicator:
      'Good practice on water conservation such as no leaking containers and overfilling,etc.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-08',
    category: 'NONE',
    indicator:
      'Construction activities are carried out in specific time of the day as approved by local officials',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-09',
    category: 'NONE',
    indicator: 'Compliance to Environmental Clearance Certificate requirements',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-10',
    category: 'NONE',
    indicator:
      'Minimum of 50% of the required unpaved surface area (USA) vegetated with indigenous and adaptable species (Philippines Green Building Code, Section 14.2)',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-100',
    itemTitle: 'Environment',
    subItemCode: 'ESH-100-11',
    category: 'NONE',
    indicator:
      'Compliance to the building site erosion and sedimentation control plan that outlines measures to be applied to prevent water pollution.',
    resultType: 'boolean',
  },
  // Safety and Health
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-01',
    category: 'NONE',
    indicator:
      'Safety and Health program approved by DOLE/implementing Office (IO)',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-02',
    category: 'NONE',
    indicator:
      'Provision of additional safety and health program (on matters related to infectious diseases) approved by Implementing Office (IO) to include scheduling of working breaks, delivery of materials, equipment and shifting of work to avoid congestion in the workplace',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-03',
    category: 'NONE',
    indicator:
      'Safety and Health committee established and maintained in accordance with Rule 1410 of Occupational Safety and Health Standards.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-04',
    category: 'NONE',
    indicator:
      'Certified/Qualified Safety and Health personnel employed and detailed at site.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-05',
    category: 'NONE',
    indicator:
      'Provision of responsible worker/s to make sure that workers follow rules on physical distancing.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-06',
    category: 'NONE',
    indicator:
      'Schedule regular good housekeeping practices including cleaning and disinfecting of construction sites specially on frequently touched surface such as tools, equipment, lifts, hoists, handrails, doors, plant cafeteria/canteen, site offices, change rooms, toilets, showers, etc.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-07',
    category: 'NONE',
    indicator:
      'Appropriate personal protective equipment (e.g. helmets, safety shoes, safety belt/lifeline, eye protection, ear plug, dust mask, etc) provided and worn by all workers/staff',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-08',
    category: 'NONE',
    indicator:
      'Provision of appropriate accommodations or shuttle services to protect against epidemic diseases, e.g. COVID-19',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-09',
    category: 'NONE',
    indicator:
      'Provision of Worker Welfare Facilities such as adequate supply of safe drinking water, sanitary and washing facilities, suitable living accommodation for workers, and separate sanitary, washing and sleeping facilities for men and women as may be applicable to ensure humane working condition',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-10',
    category: 'NONE',
    indicator: 'Heavy equipment operated by certified/qualified operators only',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-11',
    category: 'NONE',
    indicator:
      'Critical construction work done by certified/qualified skilled workers only',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-12',
    category: 'NONE',
    indicator:
      'Heavy equipment are tested and certified to be in good running condition',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-13',
    category: 'NONE',
    indicator:
      'Safety practices and procedures in general construction observed and implemented at construction site (electrical, fire protection, lighting, construction of safe walkways, protection from falling materials, shoring, scaffolding, etc.)',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-14',
    category: 'NONE',
    indicator:
      'First aid cabinets are fully equipped and readily available for treatment of sicknesses and injuries.',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-15',
    category: 'NONE',
    indicator:
      'ESH aid cabinets are fully equipped and readily available for treatment of sicknesses and injuries',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-16',
    category: 'NONE',
    indicator:
      'Provision of signage on good hygiene and sanitation, including stringent social distancing must be visible all over the work site',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-17',
    category: 'NONE',
    indicator: 'Conduct of regular safety meeting',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-18',
    category: 'NONE',
    indicator:
      'Provision of wide open spaces for the conduct of toolbox meetings to keep the required social distancing between workers',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-19',
    category: 'NONE',
    indicator:
      'Monthly construction safety and health report submitted to DOLE',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-20',
    category: 'NONE',
    indicator:
      'All operable windows shall be provided with safety features for protection against strong winds, water penetration and protection for building occupants including child safety and security (Philippines Green Building Code, Section 10.2)',
    resultType: 'boolean',
  },
  {
    itemCode: 'ESH-200',
    itemTitle: 'Safety and Health',
    subItemCode: 'ESH-200-21',
    category: 'NONE',
    indicator:
      'Provision of specific walkways (in - Out of workers) throughout the construction site to maintain the physical distancing',
    resultType: 'boolean',
  },
  // Resources Deployment
  {
    itemCode: 'RDR',
    itemTitle: 'Resources Deployment',
    subItemCode: 'RDR-01',
    category: 'NONE',
    indicator:
      'Pledged materials as per PERT/CPM or program of work were delivered at site on time.',
    resultType: 'boolean',
  },
  {
    itemCode: 'RDR',
    itemTitle: 'Resources Deployment',
    subItemCode: 'RDR-02',
    category: 'NONE',
    indicator:
      'Pledged equipment as per PERT/CPM or program of work were delivered at site on time.',
    resultType: 'boolean',
  },
  {
    itemCode: 'RDR',
    itemTitle: 'Resources Deployment',
    subItemCode: 'RDR-03',
    category: 'NONE',
    indicator:
      'Pledged manpower as per PERT/CPM or program of work were mobilized at site on time',
    resultType: 'boolean',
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

export class Migration20261210080000_SeedCpesHbwsWorkmanshipFields extends Migration {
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
