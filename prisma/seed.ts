import { PrismaClient } from "@prisma/client";
import { randomToken, slugify, nextSequence } from "../src/lib/tokens";import { hashPassword } from "../src/lib/password";
import { bpsOf } from "../src/lib/money";

const db = new PrismaClient();
const U = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`;

async function main() {
  console.log("Seeding FoodPoint…");

  // ── Admin ──────────────────────────────────────────────────────────────
  // Production: set ADMIN_PASSWORD env when seeding (e.g. Vercel env var)
  // so the first deploy gets a strong password instead of the dev default.
  // The upsert never overwrites an existing admin row (update: {}).
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  await db.admin.upsert({
    where: { email: "admin@foodpoint.local" },
    create: {
      email: "admin@foodpoint.local",
      name: "Restaurant Admin",
      passwordHash: await hashPassword(adminPassword),
    },
    update: {},
  });
  console.log(
    `  admin: admin@foodpoint.local ${process.env.ADMIN_PASSWORD ? "(custom ADMIN_PASSWORD)" : "/ admin123"}`
  );

  // ── Settings ───────────────────────────────────────────────────────────
  await db.restaurantSetting.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      name: "FoodPoint",
      tagline: "Good food, good mood.",
      phone: "+91 98765 43210",
      email: "hello@foodpoint.in",
      address: "42, Gourmet Street, Indiranagar, Bengaluru 560038",
      taxBps: 500,
      serviceChargeBps: 0,
      openTime: "11:00",
      closeTime: "23:00",
    },
    update: {},
  });

  // ── Categories ─────────────────────────────────────────────────────────
  const categories: Record<string, string> = {};
  const catDefs = [
    "Starters",
    "Soups & Salads",
    "Main Course",
    "Rice & Biryani",
    "Breads & Rotis",
    "Desserts",
    "Drinks",
  ];
  for (let i = 0; i < catDefs.length; i++) {
    const name = catDefs[i];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const cat = await db.menuCategory.upsert({
      where: { slug },
      create: { name, slug, sortOrder: i },
      update: { name, sortOrder: i },
    });
    categories[name] = cat.id;
  }

  // ── Menu items ─────────────────────────────────────────────────────────
  type Item = [
    name: string, cat: string, price: number, img: string,
    desc: string, tags: string[], extra?: { featured?: boolean; chefsPick?: boolean },
  ];
  const items: Item[] = [
    ["Samosa (2 pc)", "Starters", 99, U("photo-1601050690597-df0568f70950"), "Crisp punjabi samosas with tangy tamarind chutney.", ["veg"]],
    ["Tandoori Platter", "Starters", 349, U("photo-1555939594-58d7cb561ad1"), "Smoky tandoori tikka, kebabs and grilled veggies.", ["non-veg", "spicy"], { chefsPick: true }],
    ["Crispy Corn", "Starters", 149, U("photo-1551754655-cd27e38d2076"), "Golden fried corn tossed with peppers and spices.", ["veg", "spicy"]],
    ["Paneer Tikka", "Starters", 249, U("photo-1603894584373-5ac82b2ae398"), "Char-grilled cottage cheese in smoky masala.", ["veg", "spicy"], { featured: true }],
    ["Tomato Soup", "Soups & Salads", 129, U("photo-1547592166-23ac45744acd"), "Slow-cooked tomatoes, basil oil, sourdough crisp.", ["veg"]],
    ["Sweet Corn Soup", "Soups & Salads", 139, U("photo-1547592180-85f173990554"), "Classic indo-chinese sweet corn and pepper soup.", ["veg"]],
    ["Caesar Salad", "Soups & Salads", 199, U("photo-1546793665-c74683f339c1"), "Romaine, parmesan, garlic croutons, caesar dressing.", ["veg"], { featured: true }],
    ["Butter Chicken", "Main Course", 329, U("photo-1585937421612-70a008356fbe"), "Tandoor-roasted chicken folded into silky tomato-makhani gravy.", ["non-veg"], { chefsPick: true, featured: true }],
    ["Paneer Butter Masala", "Main Course", 299, U("photo-1631452180519-c014fe946bc7"), "Cottage cheese in rich buttery tomato gravy.", ["veg"]],
    ["Dal Makhani", "Main Course", 229, U("photo-1547592180-85f173990554"), "Black lentils simmered overnight with cream and white butter.", ["veg"]],
    ["Hakka Noodles", "Main Course", 199, U("photo-1585032226651-759b368d7246"), "Wok-tossed noodles with crunchy veggies.", ["veg"]],
    ["Sushi Platter", "Main Course", 449, U("photo-1579871494447-9811cf80d66c"), "Chef's selection of maki, nigiri and sashimi.", ["non-veg"], { featured: true }],
    ["Chicken Biryani", "Rice & Biryani", 299, U("photo-1589302168068-964664d93dc0"), "Dum-cooked basmati layered with saffron and fried onions. Served with raita.", ["non-veg", "spicy"], { featured: true }],
    ["Veg Fried Rice", "Rice & Biryani", 179, U("photo-1603133872878-684f208fb84b"), "Smoky wok rice with spring onion and carrot.", ["veg"]],
    ["Jeera Rice", "Rice & Biryani", 149, U("photo-1512058564366-18510be2db19"), "Steamed basmati tempered with ghee-roasted cumin.", ["veg"]],
    ["Butter Naan (2 pc)", "Breads & Rotis", 79, U("photo-1565557623262-b51c2513a641"), "Pillowy tandoor naan brushed with butter.", ["veg"]],
    ["Garlic Naan", "Breads & Rotis", 99, U("photo-1574653853027-5382a3d23a15"), "Naan topped with garlic, coriander and butter.", ["veg"]],
    ["Masala Dosa", "Breads & Rotis", 149, U("photo-1630383249896-424e482df921"), "Crisp golden dosa with potato masala, chutneys and sambar.", ["veg"]],
    ["Panna Cotta", "Desserts", 149, U("photo-1488477181946-6428a0291777"), "Vanilla bean panna cotta with berry compote.", ["veg"]],
    ["Chocolate Truffle", "Desserts", 169, U("photo-1551024506-0bccd828d307"), "Dark chocolate mousse with cocoa soil.", ["veg"], { featured: true }],
    ["Kulfi Falooda", "Desserts", 139, U("photo-1563805042-7684c019e1cb"), "Traditional kulfi with vermicelli, basil seeds and rose syrup.", ["veg"]],
    ["Cold Coffee", "Drinks", 129, U("photo-1461023058943-07fcbe16d735"), "Blended cold coffee crowned with whipped cream.", ["veg"]],
    ["Mango Lassi", "Drinks", 119, U("photo-1546173159-315724a31696"), "Alphonso mangoes churned with creamy curd.", ["veg"]],
    ["Virgin Mint Cooler", "Drinks", 99, U("photo-1551024709-8f23befc6f87"), "Muddled mint, lime and soda over crushed ice.", ["veg"]],
    ["Masala Chai", "Drinks", 59, U("photo-1544787219-7f47ccb76574"), "Assam tea brewed with ginger and spices.", ["veg"]],
  ];

  for (const [name, cat, price, img, desc, tags, extra] of items) {
    const slug = slugify(name);
    const existing = await db.menuItem.findFirst({ where: { name } });
    if (existing) continue;
    await db.menuItem.create({
      data: {
        name,
        slug,
        description: desc,
        pricePaise: Math.round(price * 100),
        imageUrl: img,
        categoryId: categories[cat],
        tags: JSON.stringify(tags),
        isFeatured: extra?.featured ?? false,
        isChefsPick: extra?.chefsPick ?? false,
        addOns: {
          create: [
            { name: "Extra Cheese", pricePaise: 4000, sortOrder: 0 },
            { name: "Extra Sauce", pricePaise: 2000, sortOrder: 1 },
            { name: "Extra Portion", pricePaise: 8000, sortOrder: 2 },
          ],
        },
      },
    });
  }
  console.log(`  menu items seeded`);

  // ── Tables ─────────────────────────────────────────────────────────────
  const tableCapacities = [2, 2, 4, 4, 4, 4, 6, 6, 4, 2, 8, 4];
  for (let i = 0; i < tableCapacities.length; i++) {
    const number = String(i + 1).padStart(2, "0");
    await db.diningTable.upsert({
      where: { number },
      create: {
        number,
        capacity: tableCapacities[i],
        qrToken: randomToken(16),
        sortOrder: i,
      },
      update: {},
    });
  }
  console.log("  12 tables seeded");

  // ── Offers ─────────────────────────────────────────────────────────────
  const now = new Date();
  const far = new Date(now.getTime() + 365 * 24 * 3600 * 1000);
  await db.offer.upsert({
    where: { code: "WELCOME10" },
    create: {
      name: "Welcome 10% off",
      code: "WELCOME10",
      type: "PERCENT",
      valueBps: 1000,
      minOrderPaise: 49900,
      maxDiscountPaise: 15000,
      startsAt: now,
      endsAt: far,
    },
    update: {},
  });
  await db.offer.upsert({
    where: { code: "FLAT100" },
    create: {
      name: "Flat ₹100 off",
      code: "FLAT100",
      type: "FLAT",
      valuePaise: 10000,
      minOrderPaise: 79900,
      startsAt: now,
      endsAt: far,
    },
    update: {},
  });

  // ── Sample reservations (first seed only — never duplicate) ─────────────
  if ((await db.reservation.count()) === 0) {
    const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
    const dayAfter = new Date(now.getTime() + 2 * 24 * 3600 * 1000);
    const dstr = (d: Date) => d.toISOString().slice(0, 10);
    const sampleRes = [
      { name: "Aarav Mehta", phone: "+919876543210", date: dstr(tomorrow), timeSlot: "19:00", guests: 4 },
      { name: "Diya Sharma", phone: "+919812345678", date: dstr(tomorrow), timeSlot: "20:30", guests: 2 },
      { name: "Kabir Anand", phone: "+917890123456", date: dstr(dayAfter), timeSlot: "13:00", guests: 6 },
    ];
    for (const r of sampleRes) {
      const code = await nextSequence("reservation", "RSV");
      await db.reservation.create({ data: { ...r, code, status: "PENDING" } });
    }
  }

  // ── Sample history: one closed session from yesterday (first seed only) ──
  if ((await db.tableSession.count()) === 0) {
    const table01 = await db.diningTable.findUnique({ where: { number: "01" } });
    const biryani = await db.menuItem.findFirst({ where: { name: "Chicken Biryani" } });
    const naan = await db.menuItem.findFirst({ where: { name: "Butter Naan (2 pc)" } });
    if (table01 && biryani && naan) {
    const session = await db.tableSession.create({
      data: {
        tableId: table01.id,
        sessionToken: randomToken(),
        status: "CLOSED",
        startedAt: new Date(now.getTime() - 26 * 3600 * 1000),
        closedAt: new Date(now.getTime() - 24 * 3600 * 1000),
        customerName: "Walk-in Guest",
      },
    });
    const mkOrder = async (menuItem: { id: string; name: string; pricePaise: number }, qty: number) => {
      const subtotal = menuItem.pricePaise * qty;
      const tax = bpsOf(subtotal, 500);
      const orderNumber = await nextSequence("order", "ORD");
      return db.order.create({
        data: {
          orderNumber,
          type: "DINE_IN",
          status: "SERVED",
          tableSessionId: session.id,
          tableId: table01.id,
          idempotencyKey: randomToken(16),
          subtotalPaise: subtotal,
          taxPaise: tax,
          totalPaise: subtotal + tax,
          paymentStatus: "PAID",
          items: {
            create: {
              menuItemId: menuItem.id,
              name: menuItem.name,
              unitPricePaise: menuItem.pricePaise,
              quantity: qty,
              lineTotalPaise: subtotal,
            },
          },
        },
      });
    };
    const o1 = await mkOrder(biryani, 2);
    await mkOrder(naan, 2);
    const subtotal = o1.subtotalPaise + 2 * naan.pricePaise;
    const tax = bpsOf(subtotal, 500);
    const billNumber = await nextSequence("bill", "BILL");
    const bill = await db.bill.create({
      data: {
        billNumber,
        tableSessionId: session.id,
        status: "PAID",
        subtotalPaise: subtotal,
        taxPaise: tax,
        totalPaise: subtotal + tax,
        paidAt: new Date(now.getTime() - 24 * 3600 * 1000),
      },
    });
    const reference = await nextSequence("payment", "PAY");
    await db.payment.create({
      data: {
        reference,
        billId: bill.id,
        method: "ONLINE",
        onlinePaise: subtotal + tax,
        amountPaise: subtotal + tax,
        status: "SUCCESS",
        razorpayPaymentId: "pay_demo_seed_001",
      },
    });
    }
  }

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
