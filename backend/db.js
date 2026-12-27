const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const govPricing = require('./govPricing');
const cropImages = require('./cropImages');

const DATA_DIR = path.join(__dirname, 'data');
const JSON_DB_PATH = process.env.LOCAL_DB_PATH || path.join(DATA_DIR, 'db.json');

const SEED_PRODUCTS = [
  {
    name: 'Organic Basmati Rice',
    farmerEmail: 'rajesh@farm.com',
    price: 85,
    unit: 'kg',
    category: 'grains',
    stock: 500,
    description: 'Premium quality organic basmati rice grown in the foothills of Himalayas.',
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Punjab',
    regionCity: 'Amritsar',
    regionArea: 'Bhagtanwala',
    conditionGrade: 'Grade A (Sorted & Graded)',
    govModalPrice: 82,
    rating: 4.5,
    reviewsCount: 2
  },
  {
    name: 'Fresh Alphonso Mangoes',
    farmerEmail: 'rajesh@farm.com',
    price: 120,
    unit: 'kg',
    category: 'fruits',
    stock: 200,
    description: 'Sweet and juicy Alphonso mangoes straight from the farm.',
    image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Maharashtra',
    regionCity: 'Mumbai',
    regionArea: 'Ratnagiri Belt',
    conditionGrade: 'Grade A (Sorted & Graded)',
    govModalPrice: 115,
    rating: 4.8,
    reviewsCount: 1
  },
  {
    name: 'Green Vegetables Bundle',
    farmerEmail: 'anita@farm.com',
    price: 45,
    unit: 'bundle',
    category: 'vegetables',
    stock: 300,
    description: 'Freshly harvested seasonal green vegetables.',
    image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Karnataka',
    regionCity: 'Bengaluru',
    regionArea: 'Yeshwanthpur',
    conditionGrade: 'FAQ (Fair Average Quality)',
    govModalPrice: 35,
    rating: 4.3,
    reviewsCount: 1
  },
  {
    name: 'Cold Pressed Mustard Oil',
    farmerEmail: 'rajesh@farm.com',
    price: 210,
    unit: 'litre',
    category: 'oils',
    stock: 150,
    description: 'Pure cold-pressed mustard oil with authentic flavor.',
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Rajasthan',
    regionCity: 'Jaipur',
    regionArea: 'Muhana',
    conditionGrade: 'Grade A (Sorted & Graded)',
    govModalPrice: 195,
    rating: 4.6,
    reviewsCount: 0
  },
  {
    name: 'Organic Turmeric Powder',
    farmerEmail: 'anita@farm.com',
    price: 180,
    unit: 'kg',
    category: 'spices',
    stock: 100,
    description: 'Pure organic turmeric powder with high curcumin content.',
    image: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Maharashtra',
    regionCity: 'Sangli',
    regionArea: 'Market Yard',
    conditionGrade: 'Organic Certified',
    govModalPrice: 170,
    rating: 4.4,
    reviewsCount: 0
  },
  {
    name: 'Fresh Cow Milk',
    farmerEmail: 'rajesh@farm.com',
    price: 56,
    unit: 'litre',
    category: 'dairy',
    stock: 400,
    description: 'Fresh farm cow milk, delivered daily.',
    image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Gujarat',
    regionCity: 'Anand',
    regionArea: 'Anand Town',
    conditionGrade: 'FAQ (Fair Average Quality)',
    govModalPrice: 53,
    rating: 4.7,
    reviewsCount: 0
  },
  {
    name: 'Raw Honey - Pure',
    farmerEmail: 'anita@farm.com',
    price: 350,
    unit: 'kg',
    category: 'others',
    stock: 80,
    description: '100% pure raw honey, unprocessed and unfiltered.',
    image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Madhya Pradesh',
    regionCity: 'Indore',
    regionArea: 'Chhavni',
    conditionGrade: 'Grade A (Sorted & Graded)',
    govModalPrice: 320,
    rating: 4.9,
    reviewsCount: 0
  },
  {
    name: 'Fresh Tomatoes',
    farmerEmail: 'rajesh@farm.com',
    price: 35,
    unit: 'kg',
    category: 'vegetables',
    stock: 600,
    description: 'Vine-ripened fresh tomatoes, perfect for cooking.',
    image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&h=300&fit=crop',
    visibility: 'public',
    regionState: 'Maharashtra',
    regionCity: 'Pune',
    regionArea: 'Market Yard',
    conditionGrade: 'FAQ (Fair Average Quality)',
    govModalPrice: 22,
    rating: 4.2,
    reviewsCount: 0
  }
];

const SEED_MANDI = [
  { commodity: 'Wheat', market: 'Azadpur Mandi', state: 'Delhi', minPrice: 2150, maxPrice: 2450, modalPrice: 2300, trend: 'up' },
  { commodity: 'Rice (Paddy)', market: 'Mandi Gobindgarh', state: 'Punjab', minPrice: 1950, maxPrice: 2250, modalPrice: 2100, trend: 'stable' },
  { commodity: 'Potato', market: 'Agra Mandi', state: 'UP', minPrice: 850, maxPrice: 1100, modalPrice: 950, trend: 'down' },
  { commodity: 'Onion', market: 'Lasalgaon', state: 'Maharashtra', minPrice: 1450, maxPrice: 1750, modalPrice: 1600, trend: 'up' },
  { commodity: 'Tomato', market: 'Kolar', state: 'Karnataka', minPrice: 1200, maxPrice: 1600, modalPrice: 1400, trend: 'down' },
  { commodity: 'Mustard', market: 'Alwar', state: 'Rajasthan', minPrice: 4800, maxPrice: 5200, modalPrice: 5000, trend: 'up' },
  { commodity: 'Sugarcane', market: 'Muzaffarnagar', state: 'UP', minPrice: 3400, maxPrice: 3700, modalPrice: 3550, trend: 'stable' },
  { commodity: 'Groundnut', market: 'Gondal', state: 'Gujarat', minPrice: 5200, maxPrice: 5600, modalPrice: 5400, trend: 'up' },
  { commodity: 'Maize', market: 'Gulabbagh', state: 'Bihar', minPrice: 1750, maxPrice: 2050, modalPrice: 1900, trend: 'stable' },
  { commodity: 'Cotton', market: 'Sirsa', state: 'Haryana', minPrice: 6100, maxPrice: 6500, modalPrice: 6300, trend: 'down' }
];

const usePostgres = Boolean(process.env.DATABASE_URL);
let pool = null;

function createJsonState() {
  const demoHash = bcrypt.hashSync('demo123', 10);
  const users = [
    { id: 1, name: 'Rajesh Kumar', email: 'rajesh@farm.com', passwordHash: demoHash, role: 'farmer', phone: '+91-9876543210', avatar: 'RK', createdAt: new Date().toISOString() },
    { id: 2, name: 'Priya Sharma', email: 'priya@buyer.com', passwordHash: demoHash, role: 'customer', phone: '+91-9876543211', avatar: 'PS', createdAt: new Date().toISOString() },
    { id: 3, name: 'Anita Deshmukh', email: 'anita@farm.com', passwordHash: demoHash, role: 'farmer', phone: '+91-9876543212', avatar: 'AD', createdAt: new Date().toISOString() }
  ];
  const emailToUser = Object.fromEntries(users.map(u => [u.email, u]));
  const products = SEED_PRODUCTS.map((p, idx) => {
    const owner = emailToUser[p.farmerEmail];
    return {
      id: idx + 1,
      name: p.name,
      farmerId: owner.id,
      farmer: owner.name,
      price: p.price,
      unit: p.unit,
      category: p.category,
      stock: p.stock,
      description: p.description,
      image: p.image,
      visibility: p.visibility,
      regionState: p.regionState || '',
      regionCity: p.regionCity || '',
      regionArea: p.regionArea || '',
      conditionGrade: p.conditionGrade || 'FAQ (Fair Average Quality)',
      govModalPrice: p.govModalPrice || 0,
      govSource: 'AGMARKNET Reference Benchmark (India)',
      rating: p.rating,
      reviews: p.reviewsCount,
      createdAt: new Date().toISOString()
    };
  });

  const reviews = [
    { id: 1, productId: 1, userId: 2, author: 'Amit S.', rating: 5, text: 'Excellent quality rice! Very aromatic and tastes great. Will order again.', date: '2024-12-10' },
    { id: 2, productId: 1, userId: 2, author: 'Neha P.', rating: 4, text: 'Good product. Delivery was on time. Packaging could be better.', date: '2024-12-08' },
    { id: 3, productId: 2, userId: 2, author: 'Vikram R.', rating: 5, text: 'Best mangoes I have had this season! Highly recommended.', date: '2024-12-05' },
    { id: 4, productId: 3, userId: 2, author: 'Sunita K.', rating: 4, text: 'Fresh vegetables. Good value for money.', date: '2024-12-03' }
  ];

  const orders = [
    {
      id: 'ORD-2024-001',
      customerId: 2,
      customerName: 'Priya Sharma',
      date: '2024-12-15',
      status: 'delivered',
      paymentMethod: 'UPI',
      paymentStatus: 'paid',
      paymentRef: 'UPI-2024-88101',
      farmerPayout: 665,
      transportFee: 0,
      platformFee: 0,
      transportTier: 'local',
      transportLabel: 'Local Town / Same-City Farm Pickup & Delivery',
      eta: 'Delivered',
      deliveryState: 'Delhi',
      deliveryCity: 'New Delhi',
      deliveryArea: 'Azadpur',
      total: 665,
      items: [
        { productId: 1, farmerId: 1, name: 'Organic Basmati Rice', qty: 5, price: 85 },
        { productId: 2, farmerId: 1, name: 'Fresh Alphonso Mangoes', qty: 2, price: 120 }
      ]
    },
    {
      id: 'ORD-2024-002',
      customerId: 2,
      customerName: 'Priya Sharma',
      date: '2024-12-18',
      status: 'shipped',
      paymentMethod: 'Card',
      paymentStatus: 'paid',
      paymentRef: 'CARD-2024-77120',
      farmerPayout: 420,
      transportFee: 49,
      platformFee: 0,
      transportTier: 'regional',
      transportLabel: 'Same-State Farm Transport (City/District)',
      eta: '1–2 days',
      deliveryState: 'Rajasthan',
      deliveryCity: 'Jaipur',
      deliveryArea: 'Malviya Nagar',
      total: 469,
      items: [
        { productId: 4, farmerId: 1, name: 'Cold Pressed Mustard Oil', qty: 2, price: 210 }
      ]
    },
    {
      id: 'ORD-2024-003',
      customerId: 2,
      customerName: 'Priya Sharma',
      date: '2024-12-22',
      status: 'pending',
      paymentMethod: 'COD',
      paymentStatus: 'pending_cod',
      paymentRef: '',
      farmerPayout: 315,
      transportFee: 49,
      platformFee: 0,
      transportTier: 'regional',
      transportLabel: 'Same-State Farm Transport (City/District)',
      eta: '1–2 days',
      deliveryState: 'Karnataka',
      deliveryCity: 'Bengaluru',
      deliveryArea: 'Indiranagar',
      total: 364,
      items: [
        { productId: 3, farmerId: 3, name: 'Green Vegetables Bundle', qty: 3, price: 45 },
        { productId: 5, farmerId: 3, name: 'Organic Turmeric Powder', qty: 1, price: 180 }
      ]
    }
  ];

  return {
    nextIds: { user: 4, product: products.length + 1, review: reviews.length + 1, order: 4 },
    users,
    products,
    cartItems: [],
    orders,
    reviews,
    mandiPrices: SEED_MANDI
  };
}

function readJsonDb() {
  if (!fs.existsSync(JSON_DB_PATH)) {
    fs.mkdirSync(path.dirname(JSON_DB_PATH), { recursive: true });
    const initial = createJsonState();
    fs.writeFileSync(JSON_DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  return JSON.parse(fs.readFileSync(JSON_DB_PATH, 'utf8'));
}

function writeJsonDb(state) {
  fs.mkdirSync(path.dirname(JSON_DB_PATH), { recursive: true });
  fs.writeFileSync(JSON_DB_PATH, JSON.stringify(state, null, 2), 'utf8');
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: Number(u.id),
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone || '',
    avatar: u.avatar
  };
}

function mapPgProduct(row) {
  return {
    id: Number(row.id),
    name: row.name,
    farmerId: Number(row.farmer_id),
    farmer: row.farmer_name,
    price: Number(row.price),
    unit: row.unit,
    category: row.category,
    stock: Number(row.stock),
    description: row.description,
    image: row.image,
    visibility: row.visibility,
    regionState: row.region_state || '',
    regionCity: row.region_city || '',
    regionArea: row.region_area || '',
    conditionGrade: row.condition_grade || 'FAQ (Fair Average Quality)',
    govModalPrice: Number(row.gov_modal_price || 0),
    govSource: row.gov_source || 'AGMARKNET Reference Benchmark (India)',
    rating: Number(row.rating),
    reviews: Number(row.reviews_count),
    createdAt: row.created_at
  };
}

function hydrateOrderTransparency(order) {
  const itemsSubtotal = (order.items || []).reduce((s, i) => s + Number(i.price) * Number(i.qty), 0);
  const farmerPayout = order.farmerPayout !== undefined && Number(order.farmerPayout) > 0
    ? Number(order.farmerPayout)
    : itemsSubtotal;
  const platformFee = order.platformFee !== undefined && Number(order.platformFee) > 0
    ? Number(order.platformFee)
    : 0;
  const transportFee = order.transportFee !== undefined
    ? Number(order.transportFee)
    : Math.max(0, Number(order.total) - farmerPayout - platformFee);
  return {
    ...order,
    paymentMethod: order.paymentMethod || 'Pending Selection',
    paymentStatus: order.paymentStatus || (order.paymentMethod && order.paymentMethod !== 'COD' ? 'paid' : 'unpaid'),
    paymentRef: order.paymentRef || '',
    farmerPayout,
    transportFee,
    platformFee,
    transportTier: order.transportTier || 'regional',
    transportLabel: order.transportLabel || 'Regional Warehouse → Customer Transport',
    warehouseName: order.warehouseName || govPricing.getRegionalWarehouse({ state: order.deliveryState, city: order.deliveryCity, area: order.deliveryArea }),
    eta: order.eta || '1–3 days',
    deliveryState: order.deliveryState || '',
    deliveryCity: order.deliveryCity || '',
    deliveryArea: order.deliveryArea || ''
  };
}

async function initDb() {
  if (!usePostgres) {
    const localDb = readJsonDb();
    let changed = false;
    for (const p of localDb.products) {
      if (p.image === cropImages.RICE_IMAGE && !cropImages.isRiceName(p.name)) {
        p.image = cropImages.resolveProductImage(p.name, p.category);
        changed = true;
      }
    }
    if (changed) writeJsonDb(localDb);
    return { mode: 'local-json' };
  }

  const useSsl =
    !process.env.DATABASE_URL.includes('localhost') &&
    !process.env.DATABASE_URL.includes('127.0.0.1') &&
    process.env.PGSSLMODE !== 'disable';

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: useSsl ? { rejectUnauthorized: false } : false
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('farmer', 'customer')),
      phone TEXT DEFAULT '',
      avatar TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
      unit TEXT NOT NULL DEFAULT 'kg',
      category TEXT NOT NULL DEFAULT 'others',
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      description TEXT DEFAULT '',
      image TEXT DEFAULT '',
      visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
      rating NUMERIC(3, 2) NOT NULL DEFAULT 4.5,
      reviews_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      PRIMARY KEY (user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      total NUMERIC(12, 2) NOT NULL,
      created_at DATE NOT NULL DEFAULT CURRENT_DATE
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      farmer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      price NUMERIC(10, 2) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      text TEXT NOT NULL,
      created_at DATE NOT NULL DEFAULT CURRENT_DATE
    );

    CREATE TABLE IF NOT EXISTS mandi_prices (
      id SERIAL PRIMARY KEY,
      commodity TEXT NOT NULL,
      market TEXT NOT NULL,
      state TEXT NOT NULL,
      min_price INTEGER NOT NULL,
      max_price INTEGER NOT NULL,
      modal_price INTEGER NOT NULL,
      trend TEXT NOT NULL DEFAULT 'stable'
    );

    ALTER TABLE products ADD COLUMN IF NOT EXISTS region_state TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS region_city TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS region_area TEXT DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS condition_grade TEXT DEFAULT 'FAQ (Fair Average Quality)';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS gov_modal_price NUMERIC(10, 2) DEFAULT 0;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS gov_source TEXT DEFAULT '';

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_ref TEXT DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS farmer_payout NUMERIC(12, 2) DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS transport_fee NUMERIC(10, 2) DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS platform_fee NUMERIC(10, 2) DEFAULT 0;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS transport_tier TEXT DEFAULT 'regional';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS transport_label TEXT DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS eta TEXT DEFAULT '1–3 days';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_state TEXT DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_city TEXT DEFAULT '';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_area TEXT DEFAULT '';
  `);

  const { rows: userCountRows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (userCountRows[0].count === 0) {
    const demoHash = bcrypt.hashSync('demo123', 10);
    const rajesh = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, avatar)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      ['Rajesh Kumar', 'rajesh@farm.com', demoHash, 'farmer', '+91-9876543210', 'RK']
    );
    const priya = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, avatar)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      ['Priya Sharma', 'priya@buyer.com', demoHash, 'customer', '+91-9876543211', 'PS']
    );
    const anita = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, avatar)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      ['Anita Deshmukh', 'anita@farm.com', demoHash, 'farmer', '+91-9876543212', 'AD']
    );

    const farmerMap = {
      'rajesh@farm.com': rajesh.rows[0].id,
      'anita@farm.com': anita.rows[0].id
    };

    const productIds = [];
    for (const p of SEED_PRODUCTS) {
      const res = await pool.query(
        `INSERT INTO products (farmer_id, name, price, unit, category, stock, description, image, visibility, region_state, region_city, region_area, condition_grade, gov_modal_price, gov_source, rating, reviews_count)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING id`,
        [
          farmerMap[p.farmerEmail],
          p.name,
          p.price,
          p.unit,
          p.category,
          p.stock,
          p.description,
          p.image,
          p.visibility,
          p.regionState || '',
          p.regionCity || '',
          p.regionArea || '',
          p.conditionGrade || 'FAQ (Fair Average Quality)',
          p.govModalPrice || 0,
          'AGMARKNET Reference Benchmark (India)',
          p.rating,
          p.reviewsCount
        ]
      );
      productIds.push(res.rows[0].id);
    }

    await pool.query(
      `INSERT INTO reviews (product_id, user_id, author, rating, text, created_at) VALUES
       ($1, $2, 'Amit S.', 5, 'Excellent quality rice! Very aromatic and tastes great. Will order again.', '2024-12-10'),
       ($1, $2, 'Neha P.', 4, 'Good product. Delivery was on time. Packaging could be better.', '2024-12-08'),
       ($3, $2, 'Vikram R.', 5, 'Best mangoes I have had this season! Highly recommended.', '2024-12-05')`,
      [productIds[0], priya.rows[0].id, productIds[1]]
    );
  }

  const { rows: mandiCountRows } = await pool.query('SELECT COUNT(*)::int AS count FROM mandi_prices');
  if (mandiCountRows[0].count === 0) {
    for (const m of SEED_MANDI) {
      await pool.query(
        `INSERT INTO mandi_prices (commodity, market, state, min_price, max_price, modal_price, trend)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [m.commodity, m.market, m.state, m.minPrice, m.maxPrice, m.modalPrice, m.trend]
      );
    }
  }

  const { rows: orderCountRows } = await pool.query('SELECT COUNT(*)::int AS count FROM orders');
  if (orderCountRows[0].count === 0) {
    const { rows: priyaRows } = await pool.query(`SELECT id FROM users WHERE email = 'priya@buyer.com' LIMIT 1`);
    const { rows: prodRows } = await pool.query(`SELECT id, farmer_id, name, price FROM products ORDER BY id ASC`);
    if (priyaRows[0] && prodRows.length >= 4) {
      const custId = priyaRows[0].id;
      const p1 = prodRows[0];
      const p2 = prodRows[1];
      const p3 = prodRows[3];
      await pool.query(
        `INSERT INTO orders (id, customer_id, status, total, created_at) VALUES
         ('ORD-2024-001', $1, 'delivered', 665, '2024-12-15'),
         ('ORD-2024-002', $1, 'shipped', 420, '2024-12-18')`,
        [custId]
      );
      await pool.query(
        `INSERT INTO order_items (order_id, product_id, farmer_id, name, qty, price) VALUES
         ('ORD-2024-001', $1, $2, $3, 5, $4),
         ('ORD-2024-001', $5, $6, $7, 2, $8),
         ('ORD-2024-002', $9, $10, $11, 2, $12)`,
        [p1.id, p1.farmer_id, p1.name, p1.price, p2.id, p2.farmer_id, p2.name, p2.price, p3.id, p3.farmer_id, p3.name, p3.price]
      );
    }
  }

  // Fix any existing non-rice products (e.g. Wheat) that received the old Rice default image
  const { rows: existingProdRows } = await pool.query(
    'SELECT id, name, category, image FROM products WHERE image = $1',
    [cropImages.RICE_IMAGE]
  );
  for (const row of existingProdRows) {
    if (!cropImages.isRiceName(row.name)) {
      const fixedImg = cropImages.resolveProductImage(row.name, row.category);
      await pool.query('UPDATE products SET image = $1 WHERE id = $2', [fixedImg, row.id]);
    }
  }

  return { mode: 'postgres' };
}

async function findUserByEmail(email) {
  const normalized = email.trim().toLowerCase();
  if (!usePostgres) {
    const db = readJsonDb();
    return db.users.find(u => u.email.toLowerCase() === normalized) || null;
  }
  const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(email) = $1', [normalized]);
  if (!rows[0]) return null;
  return { ...rows[0], passwordHash: rows[0].password_hash };
}

async function findUserById(id) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.users.find(u => Number(u.id) === Number(id)) || null;
  }
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  if (!rows[0]) return null;
  return { ...rows[0], passwordHash: rows[0].password_hash };
}

async function createUser({ name, email, password, role, phone }) {
  const normalized = email.trim().toLowerCase();
  const passwordHash = bcrypt.hashSync(password, 10);
  const avatar = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('') || 'U';

  if (!usePostgres) {
    const db = readJsonDb();
    const user = {
      id: db.nextIds.user++,
      name: name.trim(),
      email: normalized,
      passwordHash,
      role,
      phone: phone || '',
      avatar,
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
    writeJsonDb(db);
    return sanitizeUser(user);
  }

  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, phone, avatar)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [name.trim(), normalized, passwordHash, role, phone || '', avatar]
  );
  return sanitizeUser(rows[0]);
}

async function listProducts({ viewerUser, q = '', category = '', sort = '' }) {
  const viewerId = viewerUser ? Number(viewerUser.id) : null;
  let items = [];

  if (!usePostgres) {
    const db = readJsonDb();
    items = db.products.filter(p => p.visibility === 'public' || (viewerId !== null && Number(p.farmerId) === viewerId));
  } else {
    const { rows } = await pool.query(
      `SELECT p.*, u.name AS farmer_name
       FROM products p
       JOIN users u ON u.id = p.farmer_id
       WHERE p.visibility = 'public' OR ($1::int IS NOT NULL AND p.farmer_id = $1)`,
      [viewerId]
    );
    items = rows.map(mapPgProduct);
  }

  if (q) {
    const needle = q.toLowerCase();
    items = items.filter(p => p.name.toLowerCase().includes(needle) || p.farmer.toLowerCase().includes(needle));
  }
  if (category) {
    items = items.filter(p => p.category === category);
  }
  if (sort === 'price-low') items.sort((a, b) => a.price - b.price);
  else if (sort === 'price-high') items.sort((a, b) => b.price - a.price);
  else if (sort === 'rating') items.sort((a, b) => b.rating - a.rating);
  else if (sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
  else items.sort((a, b) => b.id - a.id);

  return items;
}

async function getProductById(id) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.products.find(p => Number(p.id) === Number(id)) || null;
  }
  const { rows } = await pool.query(
    `SELECT p.*, u.name AS farmer_name
     FROM products p
     JOIN users u ON u.id = p.farmer_id
     WHERE p.id = $1`,
    [id]
  );
  return rows[0] ? mapPgProduct(rows[0]) : null;
}

async function listFarmerProducts(farmerId) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.products.filter(p => Number(p.farmerId) === Number(farmerId)).sort((a, b) => b.id - a.id);
  }
  const { rows } = await pool.query(
    `SELECT p.*, u.name AS farmer_name
     FROM products p
     JOIN users u ON u.id = p.farmer_id
     WHERE p.farmer_id = $1
     ORDER BY p.id DESC`,
    [farmerId]
  );
  return rows.map(mapPgProduct);
}

async function createProduct(farmerUser, data) {
  const visibility = data.visibility === 'public' ? 'public' : 'private';
  if (!usePostgres) {
    const db = readJsonDb();
    const product = {
      id: db.nextIds.product++,
      name: data.name,
      farmerId: Number(farmerUser.id),
      farmer: farmerUser.name,
      price: Number(data.price),
      unit: data.unit,
      category: data.category,
      stock: Number(data.stock),
      description: data.description,
      image: data.image,
      visibility,
      regionState: data.regionState || '',
      regionCity: data.regionCity || '',
      regionArea: data.regionArea || '',
      conditionGrade: data.conditionGrade || 'FAQ (Fair Average Quality)',
      govModalPrice: Number(data.govModalPrice || 0),
      govSource: data.govSource || 'AGMARKNET Reference Benchmark (India)',
      rating: 0,
      reviews: 0,
      createdAt: new Date().toISOString()
    };
    db.products.push(product);
    writeJsonDb(db);
    return product;
  }

  const { rows } = await pool.query(
    `INSERT INTO products (farmer_id, name, price, unit, category, stock, description, image, visibility, region_state, region_city, region_area, condition_grade, gov_modal_price, gov_source, rating, reviews_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 0, 0)
     RETURNING *, $16::text AS farmer_name`,
    [
      farmerUser.id,
      data.name,
      Number(data.price),
      data.unit,
      data.category,
      Number(data.stock),
      data.description,
      data.image,
      visibility,
      data.regionState || '',
      data.regionCity || '',
      data.regionArea || '',
      data.conditionGrade || 'FAQ (Fair Average Quality)',
      Number(data.govModalPrice || 0),
      data.govSource || 'AGMARKNET Reference Benchmark (India)',
      farmerUser.name
    ]
  );
  return mapPgProduct(rows[0]);
}

async function updateProduct(id, updates) {
  if (!usePostgres) {
    const db = readJsonDb();
    const idx = db.products.findIndex(p => Number(p.id) === Number(id));
    if (idx === -1) return null;
    db.products[idx] = { ...db.products[idx], ...updates };
    writeJsonDb(db);
    return db.products[idx];
  }

  const { rows } = await pool.query(
    `UPDATE products
     SET name = $1, price = $2, unit = $3, category = $4, stock = $5, description = $6, image = $7, visibility = $8,
         region_state = $9, region_city = $10, region_area = $11, condition_grade = $12, gov_modal_price = $13, gov_source = $14
     WHERE id = $15
     RETURNING *, (SELECT name FROM users WHERE id = products.farmer_id) AS farmer_name`,
    [
      updates.name,
      Number(updates.price),
      updates.unit,
      updates.category,
      Number(updates.stock),
      updates.description,
      updates.image,
      updates.visibility,
      updates.regionState || '',
      updates.regionCity || '',
      updates.regionArea || '',
      updates.conditionGrade || 'FAQ (Fair Average Quality)',
      Number(updates.govModalPrice || 0),
      updates.govSource || 'AGMARKNET Reference Benchmark (India)',
      id
    ]
  );
  return rows[0] ? mapPgProduct(rows[0]) : null;
}

async function deleteProduct(id) {
  if (!usePostgres) {
    const db = readJsonDb();
    const before = db.products.length;
    db.products = db.products.filter(p => Number(p.id) !== Number(id));
    db.cartItems = db.cartItems.filter(c => Number(c.productId) !== Number(id));
    writeJsonDb(db);
    return db.products.length < before;
  }
  const res = await pool.query('DELETE FROM products WHERE id = $1', [id]);
  return res.rowCount > 0;
}

async function getCartForUser(userId) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.cartItems
      .filter(c => Number(c.userId) === Number(userId))
      .map(c => {
        const product = db.products.find(p => Number(p.id) === Number(c.productId));
        if (!product) return null;
        if (product.visibility === 'private' && Number(product.farmerId) !== Number(userId)) return null;
        return {
          productId: product.id,
          id: product.id,
          qty: c.quantity,
          quantity: c.quantity,
          name: product.name,
          price: product.price,
          unit: product.unit,
          image: product.image
        };
      })
      .filter(Boolean);
  }

  const { rows } = await pool.query(
    `SELECT c.product_id, c.quantity, p.name, p.price, p.unit, p.image, p.visibility, p.farmer_id
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     WHERE c.user_id = $1 AND (p.visibility = 'public' OR p.farmer_id = $1)`,
    [userId]
  );
  return rows.map(r => ({
    productId: Number(r.product_id),
    id: Number(r.product_id),
    qty: Number(r.quantity),
    quantity: Number(r.quantity),
    name: r.name,
    price: Number(r.price),
    unit: r.unit,
    image: r.image
  }));
}

async function setCartItem(userId, productId, quantity, mode = 'add') {
  if (!usePostgres) {
    const db = readJsonDb();
    const existing = db.cartItems.find(c => Number(c.userId) === Number(userId) && Number(c.productId) === Number(productId));
    if (existing) {
      existing.quantity = mode === 'set' ? quantity : existing.quantity + quantity;
      if (existing.quantity <= 0) {
        db.cartItems = db.cartItems.filter(c => !(Number(c.userId) === Number(userId) && Number(c.productId) === Number(productId)));
      }
    } else if (quantity > 0) {
      db.cartItems.push({ userId: Number(userId), productId: Number(productId), quantity });
    }
    writeJsonDb(db);
    return getCartForUser(userId);
  }

  if (mode === 'set') {
    if (quantity <= 0) {
      await pool.query('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2', [userId, productId]);
    } else {
      await pool.query(
        `INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity`,
        [userId, productId, quantity]
      );
    }
  } else {
    await pool.query(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
      [userId, productId, quantity]
    );
  }
  return getCartForUser(userId);
}

async function removeCartItem(userId, productId) {
  if (!usePostgres) {
    const db = readJsonDb();
    db.cartItems = db.cartItems.filter(c => !(Number(c.userId) === Number(userId) && Number(c.productId) === Number(productId)));
    writeJsonDb(db);
    return getCartForUser(userId);
  }
  await pool.query('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2', [userId, productId]);
  return getCartForUser(userId);
}

async function createOrder(customerUser, rawItems, orderMeta = {}) {
  const allowedMethods = new Set(['UPI', 'Card', 'NetBanking', 'COD']);
  const paymentMethod = allowedMethods.has(orderMeta.paymentMethod) ? orderMeta.paymentMethod : 'UPI';
  const paymentStatus = paymentMethod === 'COD' ? 'pending_cod' : 'paid';
  const paymentRef = paymentMethod === 'COD'
    ? ''
    : `${paymentMethod.toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const deliveryState = String(orderMeta.deliveryState || '').trim();
  const deliveryCity = String(orderMeta.deliveryCity || '').trim();
  const deliveryArea = String(orderMeta.deliveryArea || '').trim();

  if (!usePostgres) {
    const db = readJsonDb();
    const resolvedItems = [];
    let firstFarmerState = '';
    let firstFarmerCity = '';
    for (const item of rawItems) {
      const product = db.products.find(p => Number(p.id) === Number(item.productId || item.id));
      if (!product) throw new Error(`Product #${item.productId || item.id} not found`);
      if (product.visibility === 'private' && Number(product.farmerId) !== Number(customerUser.id)) {
        throw new Error(`Product "${product.name}" is private and cannot be ordered`);
      }
      if (!firstFarmerState && product.regionState) firstFarmerState = product.regionState;
      if (!firstFarmerCity && product.regionCity) firstFarmerCity = product.regionCity;
      const qty = Math.max(1, parseInt(item.qty || item.quantity || 1, 10));
      resolvedItems.push({
        productId: product.id,
        farmerId: product.farmerId,
        name: product.name,
        qty,
        price: Number(product.price)
      });
    }
    const subtotal = resolvedItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const transport = govPricing.calculateTransportBreakdown({
      farmerState: firstFarmerState,
      farmerCity: firstFarmerCity,
      deliveryState,
      deliveryCity,
      deliveryArea,
      subtotal
    });
    const orderNumber = String(db.nextIds.order++).padStart(3, '0');
    const order = hydrateOrderTransparency({
      id: `ORD-${new Date().getFullYear()}-${orderNumber}`,
      customerId: Number(customerUser.id),
      customerName: customerUser.name,
      date: new Date().toISOString().slice(0, 10),
      status: 'pending',
      paymentMethod,
      paymentStatus,
      paymentRef,
      farmerPayout: transport.farmerPayout,
      transportFee: transport.transportFee,
      platformFee: transport.platformFee,
      transportTier: transport.tier,
      transportLabel: transport.tierLabel,
      warehouseName: transport.warehouseName,
      eta: transport.eta,
      deliveryState,
      deliveryCity,
      deliveryArea,
      total: transport.total,
      items: resolvedItems
    });
    db.orders.unshift(order);
    db.cartItems = db.cartItems.filter(c => Number(c.userId) !== Number(customerUser.id));
    writeJsonDb(db);
    return order;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resolvedItems = [];
    let firstFarmerState = '';
    let firstFarmerCity = '';
    for (const item of rawItems) {
      const pid = Number(item.productId || item.id);
      const { rows } = await client.query('SELECT * FROM products WHERE id = $1', [pid]);
      const product = rows[0];
      if (!product) throw new Error(`Product #${pid} not found`);
      if (product.visibility === 'private' && Number(product.farmer_id) !== Number(customerUser.id)) {
        throw new Error(`Product "${product.name}" is private and cannot be ordered`);
      }
      if (!firstFarmerState && product.region_state) firstFarmerState = product.region_state;
      if (!firstFarmerCity && product.region_city) firstFarmerCity = product.region_city;
      const qty = Math.max(1, parseInt(item.qty || item.quantity || 1, 10));
      resolvedItems.push({
        productId: Number(product.id),
        farmerId: Number(product.farmer_id),
        name: product.name,
        qty,
        price: Number(product.price)
      });
    }
    const subtotal = resolvedItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const transport = govPricing.calculateTransportBreakdown({
      farmerState: firstFarmerState,
      farmerCity: firstFarmerCity,
      deliveryState,
      deliveryCity,
      deliveryArea,
      subtotal
    });
    const orderId = `ORD-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
    const today = new Date().toISOString().slice(0, 10);

    await client.query(
      `INSERT INTO orders (id, customer_id, status, total, created_at, payment_method, payment_status, payment_ref, farmer_payout, transport_fee, platform_fee, transport_tier, transport_label, eta, delivery_state, delivery_city, delivery_area)
       VALUES ($1, $2, 'pending', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [
        orderId,
        customerUser.id,
        transport.total,
        today,
        paymentMethod,
        paymentStatus,
        paymentRef,
        transport.farmerPayout,
        transport.transportFee,
        transport.platformFee,
        transport.tier,
        transport.tierLabel,
        transport.eta,
        deliveryState,
        deliveryCity,
        deliveryArea
      ]
    );
    for (const item of resolvedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, farmer_id, name, qty, price)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [orderId, item.productId, item.farmerId, item.name, item.qty, item.price]
      );
    }
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [customerUser.id]);
    await client.query('COMMIT');
    return hydrateOrderTransparency({
      id: orderId,
      customerId: Number(customerUser.id),
      customerName: customerUser.name,
      date: today,
      status: 'pending',
      paymentMethod,
      paymentStatus,
      paymentRef,
      farmerPayout: transport.farmerPayout,
      transportFee: transport.transportFee,
      platformFee: transport.platformFee,
      transportTier: transport.tier,
      transportLabel: transport.tierLabel,
      eta: transport.eta,
      deliveryState,
      deliveryCity,
      deliveryArea,
      total: transport.total,
      items: resolvedItems
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function payOrder(orderId, customerId, paymentMethod = 'UPI') {
  const allowed = new Set(['UPI', 'Card', 'NetBanking']);
  const method = allowed.has(paymentMethod) ? paymentMethod : 'UPI';
  const ref = `${method.toUpperCase()}-${Date.now().toString().slice(-6)}`;
  if (!usePostgres) {
    const db = readJsonDb();
    const order = db.orders.find(o => o.id === orderId && Number(o.customerId) === Number(customerId));
    if (!order) return null;
    order.paymentMethod = method;
    order.paymentStatus = 'paid';
    order.paymentRef = ref;
    writeJsonDb(db);
    return hydrateOrderTransparency(order);
  }
  const { rows } = await pool.query(
    `UPDATE orders SET payment_method = $1, payment_status = 'paid', payment_ref = $2
     WHERE id = $3 AND customer_id = $4 RETURNING *`,
    [method, ref, orderId, customerId]
  );
  if (!rows[0]) return null;
  return getOrderById(orderId);
}

function mapPgOrderRow(o, itemRows) {
  return hydrateOrderTransparency({
    id: o.id,
    customerId: Number(o.customer_id),
    date: o.created_at instanceof Date ? o.created_at.toISOString().slice(0, 10) : String(o.created_at),
    status: o.status,
    total: Number(o.total),
    paymentMethod: o.payment_method || '',
    paymentStatus: o.payment_status || '',
    paymentRef: o.payment_ref || '',
    farmerPayout: Number(o.farmer_payout || 0),
    transportFee: o.transport_fee !== undefined && o.transport_fee !== null ? Number(o.transport_fee) : undefined,
    platformFee: Number(o.platform_fee || 0),
    transportTier: o.transport_tier || 'regional',
    transportLabel: o.transport_label || '',
    eta: o.eta || '1–3 days',
    deliveryState: o.delivery_state || '',
    deliveryCity: o.delivery_city || '',
    deliveryArea: o.delivery_area || '',
    items: itemRows.map(i => ({
      productId: i.product_id ? Number(i.product_id) : null,
      farmerId: i.farmer_id ? Number(i.farmer_id) : null,
      name: i.name,
      qty: Number(i.qty),
      price: Number(i.price)
    }))
  });
}

async function listOrdersForCustomer(customerId) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.orders.filter(o => Number(o.customerId) === Number(customerId)).map(hydrateOrderTransparency);
  }
  const { rows: orderRows } = await pool.query(
    `SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC, id DESC`,
    [customerId]
  );
  const results = [];
  for (const o of orderRows) {
    const { rows: itemRows } = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [o.id]);
    results.push(mapPgOrderRow(o, itemRows));
  }
  return results;
}

async function listOrdersForFarmer(farmerId) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.orders
      .filter(o => o.items.some(i => Number(i.farmerId) === Number(farmerId)))
      .map(o => {
        const hydrated = hydrateOrderTransparency(o);
        const farmerItems = hydrated.items.filter(i => Number(i.farmerId) === Number(farmerId));
        const farmerPayout = farmerItems.reduce((s, i) => s + i.price * i.qty, 0);
        return {
          ...hydrated,
          items: farmerItems,
          farmerPayout,
          total: farmerPayout + hydrated.transportFee
        };
      });
  }

  const { rows: orderRows } = await pool.query(
    `SELECT DISTINCT o.*
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.farmer_id = $1 OR p.farmer_id = $1
     ORDER BY o.created_at DESC, o.id DESC`,
    [farmerId]
  );
  const results = [];
  for (const o of orderRows) {
    const { rows: itemRows } = await pool.query(
      `SELECT oi.*
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1 AND (oi.farmer_id = $2 OR p.farmer_id = $2)`,
      [o.id, farmerId]
    );
    const mapped = mapPgOrderRow(o, itemRows);
    const farmerPayout = mapped.items.reduce((s, i) => s + i.price * i.qty, 0);
    results.push({
      ...mapped,
      farmerPayout,
      total: farmerPayout + mapped.transportFee + mapped.platformFee
    });
  }
  return results;
}

async function getOrderById(orderId) {
  if (!usePostgres) {
    const db = readJsonDb();
    const o = db.orders.find(ord => ord.id === orderId);
    return o ? hydrateOrderTransparency(o) : null;
  }
  const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!rows[0]) return null;
  const o = rows[0];
  const { rows: itemRows } = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [o.id]);
  return mapPgOrderRow(o, itemRows);
}

async function updateOrderStatus(orderId, status) {
  if (!usePostgres) {
    const db = readJsonDb();
    const order = db.orders.find(o => o.id === orderId);
    if (!order) return null;
    order.status = status;
    writeJsonDb(db);
    return order;
  }
  const { rows } = await pool.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING *', [status, orderId]);
  if (!rows[0]) return null;
  return getOrderById(orderId);
}

async function getReviewsForProduct(productId) {
  if (!usePostgres) {
    const db = readJsonDb();
    return db.reviews.filter(r => Number(r.productId) === Number(productId)).sort((a, b) => b.id - a.id);
  }
  const { rows } = await pool.query(
    `SELECT * FROM reviews WHERE product_id = $1 ORDER BY id DESC`,
    [productId]
  );
  return rows.map(r => ({
    id: Number(r.id),
    productId: Number(r.product_id),
    author: r.author,
    rating: Number(r.rating),
    text: r.text,
    date: r.created_at instanceof Date ? r.created_at.toISOString().slice(0, 10) : String(r.created_at)
  }));
}

async function addReview(productId, user, { rating, text }) {
  const numericRating = Math.min(5, Math.max(1, Number(rating)));
  if (!usePostgres) {
    const db = readJsonDb();
    const review = {
      id: db.nextIds.review++,
      productId: Number(productId),
      userId: Number(user.id),
      author: user.name,
      rating: numericRating,
      text: text.trim(),
      date: new Date().toISOString().slice(0, 10)
    };
    db.reviews.unshift(review);
    const productReviews = db.reviews.filter(r => Number(r.productId) === Number(productId));
    const product = db.products.find(p => Number(p.id) === Number(productId));
    if (product) {
      const avg = productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length;
      product.rating = Number(avg.toFixed(1));
      product.reviews = productReviews.length;
    }
    writeJsonDb(db);
    return review;
  }

  const today = new Date().toISOString().slice(0, 10);
  const { rows } = await pool.query(
    `INSERT INTO reviews (product_id, user_id, author, rating, text, created_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [productId, user.id, user.name, numericRating, text.trim(), today]
  );
  await pool.query(
    `UPDATE products
     SET rating = (SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE product_id = $1),
         reviews_count = (SELECT COUNT(*)::int FROM reviews WHERE product_id = $1)
     WHERE id = $1`,
    [productId]
  );
  const r = rows[0];
  return {
    id: Number(r.id),
    productId: Number(r.product_id),
    author: r.author,
    rating: Number(r.rating),
    text: r.text,
    date: today
  };
}

async function listMandiPrices({ q = '', state = '' }) {
  let prices = [];
  if (!usePostgres) {
    const db = readJsonDb();
    prices = db.mandiPrices;
  } else {
    const { rows } = await pool.query('SELECT * FROM mandi_prices ORDER BY id ASC');
    prices = rows.map(r => ({
      commodity: r.commodity,
      market: r.market,
      state: r.state,
      minPrice: Number(r.min_price),
      maxPrice: Number(r.max_price),
      modalPrice: Number(r.modal_price),
      trend: r.trend
    }));
  }

  if (q) {
    const needle = q.toLowerCase();
    prices = prices.filter(m => m.commodity.toLowerCase().includes(needle));
  }
  if (state) {
    prices = prices.filter(m => m.state === state);
  }
  return prices;
}

async function getFarmerStats(farmerId) {
  const products = await listFarmerProducts(farmerId);
  const orders = await listOrdersForFarmer(farmerId);
  const totalProducts = products.length;
  const privateProducts = products.filter(p => p.visibility === 'private').length;
  const totalOrders = orders.length;
  const totalRevenue = orders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.farmerPayout || o.total), 0);
  const ratedProducts = products.filter(p => Number(p.rating) > 0);
  const avgRating = ratedProducts.length
    ? Number((ratedProducts.reduce((s, p) => s + Number(p.rating), 0) / ratedProducts.length).toFixed(1))
    : 0;
  const pendingOrders = orders.filter(o => o.status === 'pending').length;

  return {
    totalProducts,
    privateProducts,
    totalOrders,
    totalRevenue,
    avgRating,
    pendingOrders,
    recentOrders: orders.length
  };
}

module.exports = {
  initDb,
  sanitizeUser,
  findUserByEmail,
  findUserById,
  createUser,
  listProducts,
  getProductById,
  listFarmerProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getCartForUser,
  setCartItem,
  removeCartItem,
  createOrder,
  listOrdersForCustomer,
  listOrdersForFarmer,
  getOrderById,
  updateOrderStatus,
  payOrder,
  getReviewsForProduct,
  addReview,
  listMandiPrices,
  getFarmerStats
};
