import { describe, expect, it } from 'vitest';
import { AppError } from '@shopwave/shared';
import { decodeCatalogCursor, encodeCatalogCursor } from './cursor.js';
import { deriveStockStatus } from './repository.js';
import { buildCategoryTree, collectDescendantCategoryIds } from './tree.js';

describe('catalog tree & hierarchy', () => {
  const flatCategories = [
    {
      id: 'cat-kb',
      slug: 'mechanical-keyboards',
      name: 'Mechanical Keyboards',
      description: null,
      parentId: null,
      sortOrder: 1,
      productCount: 3,
    },
    {
      id: 'cat-65',
      slug: '65-percent-boards',
      name: '65% Boards',
      description: null,
      parentId: 'cat-kb',
      sortOrder: 1,
      productCount: 2,
    },
    {
      id: 'cat-sw',
      slug: 'tactile-switches',
      name: 'Tactile Switches',
      description: null,
      parentId: 'cat-kb',
      sortOrder: 2,
      productCount: 1,
    },
    {
      id: 'cat-desk',
      slug: 'desk-architecture',
      name: 'Desk Architecture',
      description: null,
      parentId: null,
      sortOrder: 2,
      productCount: 2,
    },
  ];

  it('builds nested category tree ordered by sortOrder', () => {
    const tree = buildCategoryTree(flatCategories);
    expect(tree).toHaveLength(2);
    expect(tree[0]?.slug).toBe('mechanical-keyboards');
    expect(tree[0]?.children).toHaveLength(2);
    expect(tree[0]?.children[0]?.slug).toBe('65-percent-boards');
  });

  it('collects target and all descendant category IDs', () => {
    const ids = collectDescendantCategoryIds(
      flatCategories,
      'mechanical-keyboards',
    );
    expect(ids).toEqual(['cat-kb', 'cat-65', 'cat-sw']);
    expect(
      collectDescendantCategoryIds(flatCategories, 'non-existent'),
    ).toEqual([]);
  });
});

describe('catalog cursor pagination', () => {
  it('round-trips offset cursors cleanly', () => {
    const token = encodeCatalogCursor(24);
    expect(decodeCatalogCursor(token)).toBe(24);
  });

  it('rejects malformed cursors with AppError BAD_REQUEST', () => {
    expect(() => decodeCatalogCursor('not-valid-base64-json!')).toThrow(
      AppError,
    );
  });
});

describe('stock status derivation', () => {
  it('classifies out_of_stock, low_stock, and in_stock accurately', () => {
    expect(deriveStockStatus(0, 5)).toBe('out_of_stock');
    expect(deriveStockStatus(3, 5)).toBe('low_stock');
    expect(deriveStockStatus(5, 5)).toBe('low_stock');
    expect(deriveStockStatus(6, 5)).toBe('in_stock');
  });
});
