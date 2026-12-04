'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser, CartDto } from '@shopwave/modules';
import { CartDrawer } from './cart-drawer';

interface ShopContextValue {
  user: AuthUser | null;
  cart: CartDto | null;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  toast: { message: string; tone: 'error' | 'info' } | null;
  clearToast: () => void;
  refreshAll: () => Promise<void>;
  addToCart: (variantId: string, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeLine: (itemId: string) => Promise<void>;
  moveLineToWishlist: (itemId: string) => Promise<void>;
  applyDiscount: (code: string) => Promise<void>;
  clearDiscount: () => Promise<void>;
  logout: () => Promise<void>;
}

const ShopContext = createContext<ShopContextValue | null>(null);

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    return data.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cart, setCart] = useState<CartDto | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'error' | 'info';
  } | null>(null);

  const showToast = useCallback((message: string, tone: 'error' | 'info') => {
    setToast({ message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const refreshAll = useCallback(async () => {
    try {
      const [meRes, cartRes] = await Promise.all([
        fetch('/api/v1/auth/me', { cache: 'no-store' }),
        fetch('/api/v1/cart', { cache: 'no-store' }),
      ]);
      if (meRes.ok) {
        const meData = (await meRes.json()) as { user: AuthUser | null };
        setUser(meData.user);
      }
      if (cartRes.ok) {
        const cartData = (await cartRes.json()) as { cart: CartDto };
        setCart(cartData.cart);
      }
    } catch {
      // Ignore transient network failures on background refresh
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const addToCart = useCallback(
    async (variantId: string, quantity = 1) => {
      const prevCart = cart;
      if (prevCart) {
        setCart({ ...prevCart, itemCount: prevCart.itemCount + quantity });
      }
      try {
        const res = await fetch('/api/v1/cart/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variantId, quantity }),
        });
        if (!res.ok) {
          throw new Error(await readErrorMessage(res, 'Could not add item'));
        }
        const data = (await res.json()) as { cart: CartDto };
        setCart(data.cart);
        setDrawerOpen(true);
      } catch (err) {
        setCart(prevCart);
        showToast(
          err instanceof Error ? err.message : 'Could not add item to cart',
          'error',
        );
      }
    },
    [cart, showToast],
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      const prevCart = cart;
      if (prevCart) {
        const nextLines =
          quantity === 0
            ? prevCart.lines.filter((l) => l.id !== itemId)
            : prevCart.lines.map((l) =>
                l.id === itemId ? { ...l, quantity } : l,
              );
        setCart({
          ...prevCart,
          lines: nextLines,
          itemCount: nextLines.reduce((sum, l) => sum + l.quantity, 0),
        });
      }

      try {
        const res = await fetch(`/api/v1/cart/items/${itemId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ quantity }),
        });
        if (!res.ok) {
          throw new Error(
            await readErrorMessage(res, 'Could not update quantity'),
          );
        }
        const data = (await res.json()) as { cart: CartDto };
        setCart(data.cart);
      } catch (err) {
        setCart(prevCart);
        showToast(
          err instanceof Error ? err.message : 'Failed to update cart',
          'error',
        );
      }
    },
    [cart, showToast],
  );

  const removeLine = useCallback(
    async (itemId: string) => {
      const prevCart = cart;
      if (prevCart) {
        const nextLines = prevCart.lines.filter((l) => l.id !== itemId);
        setCart({
          ...prevCart,
          lines: nextLines,
          itemCount: nextLines.reduce((sum, l) => sum + l.quantity, 0),
        });
      }
      try {
        const res = await fetch(`/api/v1/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          throw new Error(await readErrorMessage(res, 'Could not remove item'));
        }
        const data = (await res.json()) as { cart: CartDto };
        setCart(data.cart);
      } catch (err) {
        setCart(prevCart);
        showToast(
          err instanceof Error ? err.message : 'Failed to remove item',
          'error',
        );
      }
    },
    [cart, showToast],
  );

  const moveLineToWishlist = useCallback(
    async (itemId: string) => {
      try {
        const res = await fetch(
          `/api/v1/cart/items/${itemId}/move-to-wishlist`,
          { method: 'POST' },
        );
        if (!res.ok) {
          throw new Error(
            await readErrorMessage(res, 'Could not move item to wishlist'),
          );
        }
        const data = (await res.json()) as { cart: CartDto };
        setCart(data.cart);
        showToast('Saved item to your wishlist', 'info');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Sign in to save to wishlist',
          'error',
        );
      }
    },
    [showToast],
  );

  const applyDiscount = useCallback(
    async (code: string) => {
      try {
        const res = await fetch('/api/v1/cart/discount', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        if (!res.ok) {
          throw new Error(await readErrorMessage(res, 'Invalid promo code'));
        }
        const data = (await res.json()) as { cart: CartDto };
        setCart(data.cart);
        showToast(`Applied promo code ${code.toUpperCase()}`, 'info');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not apply code',
          'error',
        );
      }
    },
    [showToast],
  );

  const clearDiscount = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/cart/discount', { method: 'DELETE' });
      if (!res.ok) return;
      const data = (await res.json()) as { cart: CartDto };
      setCart(data.cart);
    } catch {
      // Ignore transient error
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    setUser(null);
    await refreshAll();
  }, [refreshAll]);

  return (
    <ShopContext.Provider
      value={{
        user,
        cart,
        drawerOpen,
        setDrawerOpen,
        toast,
        clearToast,
        refreshAll,
        addToCart,
        updateQuantity,
        removeLine,
        moveLineToWishlist,
        applyDiscount,
        clearDiscount,
        logout,
      }}
    >
      {children}
      <CartDrawer />
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          style={{ boxShadow: 'var(--shadow-popover)' }}
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border px-4 py-3 text-sm ${
            toast.tone === 'error'
              ? 'border-[var(--status-danger)]/40 bg-[var(--bg-surface)] text-[var(--status-danger)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            className="font-mono text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error('useShop must be used within ShopProvider');
  }
  return ctx;
}
