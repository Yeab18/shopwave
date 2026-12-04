import { scryptSync, randomBytes } from 'node:crypto';
import { PrismaClient, ProductStatus, UserRole, VendorStatus, DiscountType } from '@prisma/client';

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
      description: 'CNC-machined input devices, desk architecture, and tactile audio tools.',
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
        description: 'Asymmetric monitor light bars and architectural desk lamps.',
        sortOrder: 3,
      },
    }),
    prisma.category.upsert({
      where: { slug: 'desktop-audio' },
      update: { name: 'Desktop Audio', sortOrder: 4 },
      create: {
        slug: 'desktop-audio',
        name: 'Desktop Audio',
        description: 'Compact DAC/amps and studio reference nearfield monitors.',
        sortOrder: 4,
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
      categoryId: keyboardsCat.id,
      variants: [
        {
          sku: 'KUR-65-OBS-TAC',
          title: 'Obsidian Black / Tactile',
          priceCents: 24900,
          compareAtCents: 27900,
          attributes: { color: 'Obsidian Black', switch: 'Tactile 62g' },
          onHand: 28,
        },
        {
          sku: 'KUR-65-RAW-LIN',
          title: 'Bead-Blasted Silver / Linear',
          priceCents: 24900,
          compareAtCents: null,
          attributes: { color: 'Raw Silver', switch: 'Linear 50g' },
          onHand: 14,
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
      categoryId: deskMatsCat.id,
      variants: [
        {
          sku: 'ATL-SHF-WAL-110',
          title: '110cm Dual Display / Walnut',
          priceCents: 18500,
          compareAtCents: null,
          attributes: { width: '110cm', finish: 'Oiled Walnut' },
          onHand: 19,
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
      categoryId: lightingCat.id,
      variants: [
        {
          sku: 'LUM-BAR-GRY-01',
          title: 'Space Gray / Wireless Puck',
          priceCents: 12900,
          compareAtCents: 14900,
          attributes: { color: 'Space Gray', cri: '97+' },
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
      categoryId: deskMatsCat.id,
      variants: [
        {
          sku: 'ATL-MAT-CHR-LG',
          title: 'Charcoal / Large (900x400mm)',
          priceCents: 5800,
          compareAtCents: null,
          attributes: { color: 'Charcoal', size: '900x400mm' },
          onHand: 65,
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
      categoryId: audioCat.id,
      variants: [
        {
          sku: 'KUR-DAC-BLK-01',
          title: 'Matte Black / Stepped Relay',
          priceCents: 32900,
          compareAtCents: null,
          attributes: { color: 'Matte Black', output: '4.4mm + 6.35mm' },
          onHand: 9,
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
      },
      create: {
        slug: item.slug,
        title: item.title,
        brand: item.brand,
        description: item.description,
        tags: item.tags,
        status: ProductStatus.published,
        vendorId: vendor.id,
        categories: {
          create: {
            categoryId: item.categoryId,
          },
        },
      },
    });

    for (const v of item.variants) {
      const variant = await prisma.variant.upsert({
        where: { sku: v.sku },
        update: {
          title: v.title,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          attributes: v.attributes,
          isActive: true,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          title: v.title,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          attributes: v.attributes,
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

  await prisma.discount.upsert({
    where: { code: 'DESK10' },
    update: { isActive: true },
    create: {
      code: 'DESK10',
      type: DiscountType.percentage,
      value: 1000, // 10% in basis points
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
