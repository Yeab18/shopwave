import { scryptSync, randomBytes } from 'node:crypto';
import {
  DiscountType,
  PrismaClient,
  ProductStatus,
  ReviewStatus,
  UserRole,
  VendorStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

function hashDevPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function main() {
  const demoPasswordHash = hashDevPassword('ShopwaveDemo!2026');

  const [customer, vendorUser, adminUser] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'customer@shopwave.dev' },
      update: { name: 'Maya Lin' },
      create: {
        email: 'customer@shopwave.dev',
        name: 'Maya Lin',
        passwordHash: demoPasswordHash,
        emailVerifiedAt: new Date(),
        role: UserRole.customer,
      },
    }),
    prisma.user.upsert({
      where: { email: 'studio@kurohardware.dev' },
      update: { name: 'Kuro Hardware Studio' },
      create: {
        email: 'studio@kurohardware.dev',
        name: 'Kuro Hardware Studio',
        passwordHash: demoPasswordHash,
        emailVerifiedAt: new Date(),
        role: UserRole.vendor,
      },
    }),
    prisma.user.upsert({
      where: { email: 'admin@shopwave.dev' },
      update: { name: 'Shopwave Admin' },
      create: {
        email: 'admin@shopwave.dev',
        name: 'Shopwave Admin',
        passwordHash: demoPasswordHash,
        emailVerifiedAt: new Date(),
        role: UserRole.super_admin,
      },
    }),
  ]);

  const vendor = await prisma.vendor.upsert({
    where: { slug: 'kuro-hardware' },
    update: { name: 'Kuro Hardware', status: VendorStatus.active },
    create: {
      slug: 'kuro-hardware',
      name: 'Kuro Hardware',
      description:
        'CNC-machined input devices, desk architecture, and tactile audio tools.',
      status: VendorStatus.active,
      members: {
        create: {
          userId: vendorUser.id,
          role: 'owner',
        },
      },
    },
  });

  const [keyboardsCat, deskMatsCat, lightingCat, audioCat] = await Promise.all([
    prisma.category.upsert({
      where: { slug: 'mechanical-keyboards' },
      update: { name: 'Mechanical Keyboards', sortOrder: 1 },
      create: {
        slug: 'mechanical-keyboards',
        name: 'Mechanical Keyboards',
        description: 'Gasket-mounted aluminum boards and precision switches.',
        sortOrder: 1,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'desk-architecture' },
      update: { name: 'Desk Architecture', sortOrder: 2 },
      create: {
        slug: 'desk-architecture',
        name: 'Desk Architecture',
        description: 'Monitor risers, merino felt mats, and cable trays.',
        sortOrder: 2,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'task-lighting' },
      update: { name: 'Task Lighting', sortOrder: 3 },
      create: {
        slug: 'task-lighting',
        name: 'Task Lighting',
        description:
          'Asymmetric monitor light bars and architectural desk lamps.',
        sortOrder: 3,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'desktop-audio' },
      update: { name: 'Desktop Audio', sortOrder: 4 },
      create: {
        slug: 'desktop-audio',
        name: 'Desktop Audio',
        description:
          'Compact DAC/amps and studio reference nearfield monitors.',
        sortOrder: 4,
      },
    }),
  ]);

  const [compactBoardsCat, macropadsCat] = await Promise.all([
    prisma.category.upsert({
      where: { slug: 'compact-boards' },
      update: {
        name: '65% & 75% Boards',
        parentId: keyboardsCat.id,
        sortOrder: 1,
      },
      create: {
        slug: 'compact-boards',
        name: '65% & 75% Boards',
        description: 'Compact aluminum layouts for clean desk ergonomics.',
        parentId: keyboardsCat.id,
        sortOrder: 1,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'macropads-numpads' },
      update: {
        name: 'Macropads & Numpads',
        parentId: keyboardsCat.id,
        sortOrder: 2,
      },
      create: {
        slug: 'macropads-numpads',
        name: 'Macropads & Numpads',
        description: 'Programmable rotary encoders and companion numeric pads.',
        parentId: keyboardsCat.id,
        sortOrder: 2,
      },
    }),
  ]);

  const catalogSeed = [
    {
      slug: 'kuro-65-anodized-keyboard',
      title: 'Kuro 65 Anodized Mechanical Keyboard',
      brand: 'Kuro Hardware',
      description:
        'CNC-milled 6063 aluminum chassis, FR4 plate, hot-swap PCB with QMK/VIA support, and custom lubricated tactile switches.',
      tags: ['mechanical', '65%', 'wireless', 'aluminum'],
      categoryIds: [keyboardsCat.id, compactBoardsCat.id],
      ratingAvg: 4.9,
      reviewCount: 2,
      images: [
        {
          url: '/images/products/kuro-65.svg',
          alt: 'Kuro 65 Anodized Mechanical Keyboard top-down layout',
        },
      ],
      variants: [
        {
          sku: 'KUR-65-OBS-TAC',
          title: 'Obsidian Black / Tactile 62g',
          priceCents: 24900,
          compareAtCents: 27900,
          attributes: { color: 'Obsidian Black', switch: 'Tactile 62g' },
          weightGrams: 1420,
          onHand: 28,
        },
        {
          sku: 'KUR-65-RAW-LIN',
          title: 'Bead-Blasted Silver / Linear 50g',
          priceCents: 24900,
          compareAtCents: null,
          attributes: { color: 'Raw Silver', switch: 'Linear 50g' },
          weightGrams: 1420,
          onHand: 4,
        },
      ],
    },
    {
      slug: 'kuro-20-rotary-macropad',
      title: 'Kuro 20 Programmable Rotary Numpad',
      brand: 'Kuro Hardware',
      description:
        'Detented CNC brass rotary encoder paired with a 20-key south-facing hot-swap matrix for timeline scrubbing and CAD shortcuts.',
      tags: ['macropad', 'numpad', 'rotary', 'qmk'],
      categoryIds: [keyboardsCat.id, macropadsCat.id],
      ratingAvg: 4.8,
      reviewCount: 1,
      images: [
        {
          url: '/images/products/kuro-numpad.svg',
          alt: 'Kuro 20 Programmable Rotary Numpad',
        },
      ],
      variants: [
        {
          sku: 'KUR-20-OBS-ENC',
          title: 'Obsidian / Vermilion Enter',
          priceCents: 11900,
          compareAtCents: null,
          attributes: { color: 'Obsidian', encoder: 'Stepped Brass' },
          weightGrams: 540,
          onHand: 16,
        },
      ],
    },
    {
      slug: 'monolith-walnut-monitor-shelf',
      title: 'Monolith Walnut & Steel Monitor Shelf',
      brand: 'Atelier Desk',
      description:
        'Solid American walnut deck over powder-coated 3mm steel legs with integrated MagSafe puck channel and rear cable lip.',
      tags: ['walnut', 'ergonomic', 'monitor-stand'],
      categoryIds: [deskMatsCat.id],
      ratingAvg: 4.7,
      reviewCount: 1,
      images: [
        {
          url: '/images/products/monolith-shelf.svg',
          alt: 'Monolith Walnut & Steel Monitor Shelf',
        },
      ],
      variants: [
        {
          sku: 'ATL-SHF-WAL-110',
          title: '110cm Dual Display / Walnut',
          priceCents: 18500,
          compareAtCents: null,
          attributes: { width: '110cm', finish: 'Oiled Walnut' },
          weightGrams: 4600,
          onHand: 19,
        },
        {
          sku: 'ATL-SHF-WAL-080',
          title: '80cm Single Display / Walnut',
          priceCents: 14500,
          compareAtCents: null,
          attributes: { width: '80cm', finish: 'Oiled Walnut' },
          weightGrams: 3400,
          onHand: 0,
        },
      ],
    },
    {
      slug: 'halo-asymmetric-light-bar',
      title: 'Halo Asymmetric Monitor Light Bar',
      brand: 'LumenLab',
      description:
        'CRI 97+ glare-free asymmetric optics with wireless rotary dimmer puck and auto-ambient lux calibration.',
      tags: ['lighting', 'cri-97', 'usb-c'],
      categoryIds: [lightingCat.id],
      ratingAvg: 4.8,
      reviewCount: 1,
      images: [
        {
          url: '/images/products/halo-light-bar.svg',
          alt: 'Halo Asymmetric Monitor Light Bar casting warm desk beam',
        },
      ],
      variants: [
        {
          sku: 'LUM-BAR-GRY-01',
          title: 'Space Gray / Wireless Puck',
          priceCents: 12900,
          compareAtCents: 14900,
          attributes: { color: 'Space Gray', cri: '97+' },
          weightGrams: 680,
          onHand: 42,
        },
      ],
    },
    {
      slug: 'arc-merino-felt-desk-mat',
      title: 'Arc Merino Felt Desk Mat',
      brand: 'Atelier Desk',
      description:
        '4mm German merino wool felt bonded to a natural cork grip base for silent mouse tracking and acoustic dampening.',
      tags: ['felt', 'desk-mat', 'acoustic'],
      categoryIds: [deskMatsCat.id],
      ratingAvg: 4.6,
      reviewCount: 1,
      images: [
        {
          url: '/images/products/arc-desk-mat.svg',
          alt: 'Arc Merino Felt Desk Mat in Charcoal',
        },
      ],
      variants: [
        {
          sku: 'ATL-MAT-CHR-LG',
          title: 'Charcoal / Large (900x400mm)',
          priceCents: 5800,
          compareAtCents: null,
          attributes: { color: 'Charcoal', size: '900x400mm' },
          weightGrams: 620,
          onHand: 65,
        },
        {
          sku: 'ATL-MAT-CHR-XL',
          title: 'Charcoal / Studio XL (1100x450mm)',
          priceCents: 7200,
          compareAtCents: null,
          attributes: { color: 'Charcoal', size: '1100x450mm' },
          weightGrams: 840,
          onHand: 22,
        },
      ],
    },
    {
      slug: 'pulse-desktop-dac-amp',
      title: 'Pulse R2R Desktop DAC & Headphone Amp',
      brand: 'Kuro Hardware',
      description:
        'Balanced 4.4mm + 6.35mm discrete output stage in a weighted machined enclosure with stepped relay volume control.',
      tags: ['dac', 'audio', 'balanced'],
      categoryIds: [audioCat.id],
      ratingAvg: 5.0,
      reviewCount: 1,
      images: [
        {
          url: '/images/products/pulse-dac.svg',
          alt: 'Pulse R2R Desktop DAC and Headphone Amp front panel',
        },
      ],
      variants: [
        {
          sku: 'KUR-DAC-BLK-01',
          title: 'Matte Black / Stepped Relay',
          priceCents: 32900,
          compareAtCents: null,
          attributes: { color: 'Matte Black', output: '4.4mm + 6.35mm' },
          weightGrams: 1850,
          onHand: 3,
        },
      ],
    },
    {
      slug: 'cantilever-architect-task-lamp',
      title: 'Lumen Cantilever Architect Task Lamp',
      brand: 'LumenLab',
      description:
        'Counterbalanced anodized aluminum arm with precision friction hinge and continuous 2700K–5000K color tuning.',
      tags: ['lamp', 'lighting', 'aluminum'],
      categoryIds: [lightingCat.id],
      ratingAvg: 4.5,
      reviewCount: 0,
      images: [
        {
          url: '/images/products/lumen-desk-lamp.svg',
          alt: 'Lumen Cantilever Architect Task Lamp',
        },
      ],
      variants: [
        {
          sku: 'LUM-LMP-OBS-01',
          title: 'Anodized Slate / Weighted Base',
          priceCents: 21500,
          compareAtCents: 24500,
          attributes: { color: 'Slate', mounting: 'Weighted Base' },
          weightGrams: 2900,
          onHand: 11,
        },
      ],
    },
    {
      slug: 'sonicform-reference-nearfield-monitors',
      title: 'Sonicform M4 Reference Nearfield Monitors',
      brand: 'Sonicform',
      description:
        'Compact bi-amplified 4-inch Kevlar studio monitors tuned for tight desk boundary placement with DSP room correction.',
      tags: ['speakers', 'monitors', 'audio', 'studio'],
      categoryIds: [audioCat.id],
      ratingAvg: 4.9,
      reviewCount: 0,
      images: [
        {
          url: '/images/products/studio-monitors.svg',
          alt: 'Sonicform M4 Reference Nearfield Monitors pair',
        },
      ],
      variants: [
        {
          sku: 'SNC-MON-M4-BLK',
          title: 'Satin Black / Matched Pair',
          priceCents: 44900,
          compareAtCents: null,
          attributes: { finish: 'Satin Black', driver: '4-inch Kevlar' },
          weightGrams: 6400,
          onHand: 8,
        },
      ],
    },
  ];

  for (const item of catalogSeed) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        title: item.title,
        brand: item.brand,
        description: item.description,
        tags: item.tags,
        status: ProductStatus.published,
        vendorId: vendor.id,
        ratingAvg: item.ratingAvg,
        reviewCount: item.reviewCount,
      },
      create: {
        slug: item.slug,
        title: item.title,
        brand: item.brand,
        description: item.description,
        tags: item.tags,
        status: ProductStatus.published,
        vendorId: vendor.id,
        ratingAvg: item.ratingAvg,
        reviewCount: item.reviewCount,
      },
    });

    for (const categoryId of item.categoryIds) {
      await prisma.productCategory.upsert({
        where: {
          productId_categoryId: {
            productId: product.id,
            categoryId,
          },
        },
        update: {},
        create: {
          productId: product.id,
          categoryId,
        },
      });
    }

    const existingImages = await prisma.productImage.count({
      where: { productId: product.id },
    });
    if (existingImages === 0) {
      await prisma.productImage.createMany({
        data: item.images.map((img, idx) => ({
          productId: product.id,
          url: img.url,
          alt: img.alt,
          sortOrder: idx,
          width: 800,
          height: 600,
        })),
      });
    }

    for (const v of item.variants) {
      const variant = await prisma.variant.upsert({
        where: { sku: v.sku },
        update: {
          title: v.title,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          attributes: v.attributes,
          weightGrams: v.weightGrams,
          isActive: true,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          title: v.title,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          attributes: v.attributes,
          weightGrams: v.weightGrams,
          isActive: true,
        },
      });

      await prisma.inventoryItem.upsert({
        where: { variantId: variant.id },
        update: {},
        create: {
          variantId: variant.id,
          onHand: v.onHand,
          reserved: 0,
          lowStockThreshold: 5,
        },
      });
    }
  }

  const kuro65 = await prisma.product.findUnique({
    where: { slug: 'kuro-65-anodized-keyboard' },
  });
  if (kuro65) {
    await prisma.review.upsert({
      where: {
        productId_userId: {
          productId: kuro65.id,
          userId: customer.id,
        },
      },
      update: {},
      create: {
        productId: kuro65.id,
        userId: customer.id,
        rating: 5,
        title: 'Machined tolerance is unreal',
        body: 'Zero ping on the FR4 plate and the tactile 62g switches feel crisp right out of the box.',
        isVerified: true,
        status: ReviewStatus.approved,
      },
    });
  }

  await prisma.discount.upsert({
    where: { code: 'DESK10' },
    update: { isActive: true },
    create: {
      code: 'DESK10',
      type: DiscountType.percentage,
      value: 1000,
      minSubtotalCents: 5000,
      isActive: true,
    },
  });

  await prisma.wishlist.upsert({
    where: { userId: customer.id },
    update: {},
    create: {
      userId: customer.id,
    },
  });

  console.log(
    `Seeded Shopwave: users=(${customer.email}, ${vendorUser.email}, ${adminUser.email}), vendor=${vendor.slug}, products=${catalogSeed.length}`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
