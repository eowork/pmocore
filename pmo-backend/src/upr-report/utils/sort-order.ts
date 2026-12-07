import { BadRequestException } from '@nestjs/common';

/**
 * Ordering helpers shared by the UPR report sections that carry a sort_order (initiatives,
 * best practices, challenges/opportunities, future goals).
 *
 * sort_order stays a plain integer. A reorder or move loads the section's rows, rearranges
 * them in memory and renumbers 1..n; the ORM's change tracking then writes only the rows
 * whose value changed. This also closes gaps left by soft-deleted rows.
 */
export interface Sortable {
  id: string;
  sort_order: number;
}

/** Renumber to 1..n in the array's order. Unchanged rows stay clean and are not updated. */
export function applySortOrder(items: Sortable[]): void {
  items.forEach((item, index) => {
    item.sort_order = index + 1;
  });
}

/**
 * Arrange items in the order of ids and renumber them.
 *
 * ids must name every item exactly once (400 otherwise), so a client working from a stale
 * list cannot silently drop or misplace a row. Duplicates are already rejected by the DTO.
 *
 * @param label plural name used in the error, e.g. "initiatives"
 */
export function reorderByIds<T extends Sortable>(
  items: T[],
  ids: string[],
  label: string,
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const requested = new Set(ids);
  const unknown = ids.filter((id) => !byId.has(id));
  const missing = items
    .filter((item) => !requested.has(item.id))
    .map((item) => item.id);

  if (unknown.length > 0 || missing.length > 0) {
    const problems: string[] = [];
    if (unknown.length > 0) {
      problems.push(`not in this report: ${unknown.join(', ')}`);
    }
    if (missing.length > 0) {
      problems.push(`missing from ids: ${missing.join(', ')}`);
    }
    throw new BadRequestException(
      `ids must list every one of the report's ${label} exactly once (${problems.join('; ')})`,
    );
  }

  const ordered = ids.map((id) => byId.get(id)!);
  applySortOrder(ordered);
  return ordered;
}

/**
 * Move the item with id to a 1-based position and renumber. A position past the end moves
 * it to the end. Returns the list in its new order. The item must be in the list.
 */
export function moveToPosition<T extends Sortable>(
  items: T[],
  id: string,
  position: number,
): T[] {
  const list = [...items];
  const from = list.findIndex((item) => item.id === id);
  const to = Math.min(position, list.length) - 1;

  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  applySortOrder(list);
  return list;
}
