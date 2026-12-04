export const INVENTORY_MODULE = 'inventory' as const;

export function availableStock(onHand: number, reserved: number): number {
  return Math.max(0, onHand - reserved);
}
