import { Card, Skeleton } from '@shopwave/ui';
import { StorefrontHeader } from '@/components/storefront-header';

export default function ProductsLoading() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)]">
      <StorefrontHeader />
      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8 sm:py-12">
        <div className="border-b border-[var(--border-hairline)] pb-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-3 h-9 w-64" />
        </div>
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="hidden lg:col-span-3 lg:block">
            <Card className="p-5 space-y-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-3/4" />
            </Card>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-9 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Card key={idx} className="overflow-hidden">
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <div className="p-5 space-y-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-5 w-4/5" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </Card>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
