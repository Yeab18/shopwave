import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCatalogProductBySlug } from '@shopwave/modules';
import { AppError } from '@shopwave/shared';
import { ProductDetailView } from '@/components/product-detail-view';
import { StorefrontHeader } from '@/components/storefront-header';

export const dynamic = 'force-dynamic';

type PageParams = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: PageParams;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getCatalogProductBySlug(slug);
    return {
      title: product.seoTitle ?? `${product.title} — Shopwave`,
      description: product.seoDescription ?? product.description,
    };
  } catch {
    return {
      title: 'Product — Shopwave',
    };
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: PageParams;
}) {
  const { slug } = await params;

  let product;
  try {
    product = await getCatalogProductBySlug(slug);
  } catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') {
      notFound();
    }
    throw error;
  }

  const defaultVariant = product.variants[0];
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    brand: { '@type': 'Brand', name: product.brand },
    sku: defaultVariant?.sku,
    ...(defaultVariant
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: defaultVariant.currency,
            price: (defaultVariant.priceCents / 100).toFixed(2),
            availability:
              defaultVariant.availableStock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
          },
        }
      : {}),
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <StorefrontHeader />
      <main id="main-content">
        <ProductDetailView product={product} />
      </main>
    </div>
  );
}
