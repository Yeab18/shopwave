import type { CategoryNode } from './types.js';

export interface FlatCategoryRecord {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  productCount: number;
}

/**
 * Builds a deterministic hierarchical category tree ordered by sortOrder and name.
 */
export function buildCategoryTree(
  records: readonly FlatCategoryRecord[],
): CategoryNode[] {
  const sorted = [...records].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );
  const byId = new Map<string, CategoryNode>();
  const roots: CategoryNode[] = [];

  for (const row of sorted) {
    byId.set(row.id, {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      parentId: row.parentId,
      productCount: row.productCount,
      children: [],
    });
  }

  for (const row of sorted) {
    const node = byId.get(row.id);
    if (!node) continue;
    if (row.parentId && byId.has(row.parentId)) {
      byId.get(row.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

/**
 * Collects the target category ID and all descendant category IDs for hierarchical filtering.
 */
export function collectDescendantCategoryIds(
  records: readonly FlatCategoryRecord[],
  targetSlug: string,
): string[] {
  const target = records.find((c) => c.slug === targetSlug);
  if (!target) return [];

  const childrenByParent = new Map<string, string[]>();
  for (const row of records) {
    if (!row.parentId) continue;
    const list = childrenByParent.get(row.parentId) ?? [];
    list.push(row.id);
    childrenByParent.set(row.parentId, list);
  }

  const collected: string[] = [];
  const queue: string[] = [target.id];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    collected.push(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      queue.push(childId);
    }
  }

  return collected;
}
