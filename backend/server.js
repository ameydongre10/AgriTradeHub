require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const db = require('./db');
const govPricing = require('./govPricing');
const { signToken, requireAuth, optionalAuth, requireRole } = require('./middleware/auth');

const app = express();
const PORT = Number(process.env.PORT || 5000);

const DEFAULT_IMAGES = {
  grains: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop',
  fruits: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=400&h=300&fit=crop',
  vegetables: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
  oils: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop',
  spices: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?w=400&h=300&fit=crop',
  dairy: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',
  others: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop'
};

const VALID_CATEGORIES = new Set(Object.keys(DEFAULT_IMAGES));
const VALID_ORDER_STATUSES = new Set(['pending', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled']);

const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:') ||
        origin.endsWith('.vercel.app') ||
        configuredOrigins.includes(origin) ||
        configuredOrigins.includes('*')
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  })
);

app.use(express.json({ limit: '1mb' }));

function validateProductPayload(body, existing = null) {
  const name = String(body.name ?? existing?.name ?? '').trim();
  const price = Number(body.price ?? existing?.price);
  const stock = Number(body.stock ?? existing?.stock ?? 0);
  const unit = String(body.unit ?? existing?.unit ?? 'kg').trim() || 'kg';
  const categoryRaw = String(body.category ?? existing?.category ?? 'others').trim().toLowerCase();
  const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'others';
  const description = String(body.description ?? existing?.description ?? '').trim();
  const imageInput = String(body.image ?? existing?.image ?? '').trim();
  const image = imageInput || DEFAULT_IMAGES[category] || DEFAULT_IMAGES.others;
  const visibility = (body.visibility ?? existing?.visibility ?? 'private') === 'public' ? 'public' : 'private';
  const regionState = govPricing.normalizeState(body.regionState ?? existing?.regionState ?? '');
  const regionCity = String(body.regionCity ?? existing?.regionCity ?? '').trim();
  const regionArea = String(body.regionArea ?? existing?.regionArea ?? '').trim();
  const conditionGrade = String(body.conditionGrade ?? existing?.conditionGrade ?? 'FAQ (Fair Average Quality)').trim();
  const govModalPrice = Number(body.govModalPrice ?? existing?.govModalPrice ?? 0) || 0;
  const govSource = String(body.govSource ?? existing?.govSource ?? 'AGMARKNET Reference Benchmark (India)').trim();

  if (!name) return { error: 'Product name is required' };
  if (!Number.isFinite(price) || price <= 0) return { error: 'Price must be greater than 0' };
  if (!Number.isFinite(stock) || stock < 0) return { error: 'Stock must be 0 or greater' };

  return {
    data: {
      name,
      price: Number(price.toFixed(2)),
      unit,
      category,
      stock: Math.floor(stock),
      description: description || `${name} fresh from farm.`,
      image,
      visibility,
      regionState,
      regionCity,
      regionArea,
      conditionGrade,
      govModalPrice,
      govSource
    }
  };
}

// Root & Health check for Render
app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'agritradehub-api', health: '/api/health' });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'agritradehub-api', timestamp: new Date().toISOString() });
});

// ===== AUTH =====
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role = 'customer', phone = '' } = req.body || {};
    if (!name || !String(name).trim()) return res.status(400).json({ message: 'Name is required' });
    if (!email || !String(email).includes('@')) return res.status(400).json({ message: 'Valid email is required' });
    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const cleanRole = role === 'farmer' ? 'farmer' : 'customer';
    const existing = await db.findUserByEmail(email);
    if (existing) return res.status(409).json({ message: 'An account with this email already exists' });

    const user = await db.createUser({ name, email, password, role: cleanRole, phone });
    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const userRecord = await db.findUserByEmail(email);
    if (!userRecord || !bcrypt.compareSync(String(password), userRecord.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const user = db.sanitizeUser(userRecord);
    const token = signToken(user);
    return res.json({ token, user });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Login failed' });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const userRecord = await db.findUserById(req.user.id);
  if (!userRecord) return res.status(404).json({ message: 'User not found' });
  return res.json({ user: db.sanitizeUser(userRecord) });
});

// ===== PRODUCTS =====
app.get('/api/products', optionalAuth, async (req, res) => {
  try {
    const { q = '', category = '', sort = '' } = req.query;
    const products = await db.listProducts({ viewerUser: req.user, q: String(q), category: String(category), sort: String(sort) });
    return res.json(products);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load products' });
  }
});

app.get('/api/products/:id', optionalAuth, async (req, res) => {
  try {
    const product = await db.getProductById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.visibility === 'private' && (!req.user || Number(req.user.id) !== Number(product.farmerId))) {
      return res.status(403).json({ message: 'This product is private and only visible to its owner' });
    }
    return res.json(product);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load product' });
  }
});

app.post('/api/products', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const parsed = validateProductPayload(req.body || {});
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const product = await db.createProduct(req.user, parsed.data);
    return res.status(201).json(product);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to create product' });
  }
});

app.put('/api/products/:id', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const existing = await db.getProductById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Product not found' });
    if (Number(existing.farmerId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'You can only edit your own products' });
    }
    const parsed = validateProductPayload(req.body || {}, existing);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const updated = await db.updateProduct(existing.id, parsed.data);
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to update product' });
  }
});

app.delete('/api/products/:id', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const existing = await db.getProductById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Product not found' });
    if (Number(existing.farmerId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'You can only delete your own products' });
    }
    await db.deleteProduct(existing.id);
    return res.json({ deleted: true, id: existing.id });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to delete product' });
  }
});

// ===== REVIEWS =====
app.get('/api/products/:id/reviews', optionalAuth, async (req, res) => {
  try {
    const product = await db.getProductById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.visibility === 'private' && (!req.user || Number(req.user.id) !== Number(product.farmerId))) {
      return res.status(403).json({ message: 'This product is private' });
    }
    const reviews = await db.getReviewsForProduct(product.id);
    return res.json(reviews);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load reviews' });
  }
});

app.post('/api/products/:id/reviews', requireAuth, async (req, res) => {
  try {
    const product = await db.getProductById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.visibility === 'private' && Number(req.user.id) !== Number(product.farmerId)) {
      return res.status(403).json({ message: 'Cannot review a private product' });
    }
    const { rating, text } = req.body || {};
    if (!text || !String(text).trim()) return res.status(400).json({ message: 'Review text is required' });
    const review = await db.addReview(product.id, req.user, { rating: Number(rating || 5), text });
    return res.status(201).json(review);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to add review' });
  }
});

// ===== CART (CUSTOMER ONLY) =====
app.get('/api/cart', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const items = await db.getCartForUser(req.user.id);
    return res.json(items);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load cart' });
  }
});

app.post('/api/cart', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body || {};
    const product = await db.getProductById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.visibility === 'private' && Number(product.farmerId) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'This product is private and cannot be added to cart' });
    }
    const items = await db.setCartItem(req.user.id, product.id, Math.max(1, parseInt(quantity, 10) || 1), 'add');
    return res.json(items);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to update cart' });
  }
});

app.put('/api/cart', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const { productId, quantity } = req.body || {};
    const items = await db.setCartItem(req.user.id, Number(productId), parseInt(quantity, 10) || 0, 'set');
    return res.json(items);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to update cart' });
  }
});

app.delete('/api/cart/:productId', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const items = await db.removeCartItem(req.user.id, Number(req.params.productId));
    return res.json(items);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to remove cart item' });
  }
});

// ===== ORDERS =====
app.get('/api/orders', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const orders = await db.listOrdersForCustomer(req.user.id);
    return res.json(orders);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load orders' });
  }
});

app.get('/api/orders/:id', requireAuth, async (req, res) => {
  try {
    const order = await db.getOrderById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const isCustomer = Number(order.customerId) === Number(req.user.id);
    const isFarmerInOrder = order.items.some(i => Number(i.farmerId) === Number(req.user.id));
    if (!isCustomer && !isFarmerInOrder) {
      return res.status(403).json({ message: 'Access denied to this order' });
    }
    return res.json(order);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load order' });
  }
});

app.post('/api/orders', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const { items, paymentMethod = 'UPI', deliveryState = '', deliveryCity = '', deliveryArea = '' } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order items are required' });
    }
    const order = await db.createOrder(req.user, items, {
      paymentMethod,
      deliveryState,
      deliveryCity,
      deliveryArea
    });
    return res.status(201).json(order);
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Failed to place order' });
  }
});

app.post('/api/orders/:id/pay', requireAuth, requireRole('customer'), async (req, res) => {
  try {
    const { paymentMethod = 'UPI' } = req.body || {};
    const updated = await db.payOrder(req.params.id, req.user.id, paymentMethod);
    if (!updated) return res.status(404).json({ message: 'Order not found' });
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Payment failed' });
  }
});

app.put('/api/orders/:id/status', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!VALID_ORDER_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }
    const existing = await db.getOrderById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Order not found' });
    const farmerProducts = await db.listFarmerProducts(req.user.id);
    const ownedProductIds = new Set(farmerProducts.map(p => Number(p.id)));
    const ownsItem = existing.items.some(
      i => Number(i.farmerId) === Number(req.user.id) || (i.productId && ownedProductIds.has(Number(i.productId)))
    );
    if (!ownsItem) {
      return res.status(403).json({ message: 'You can only update orders containing your products' });
    }
    const updated = await db.updateOrderStatus(existing.id, status);
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to update order status' });
  }
});

// ===== MANDI & OFFICIAL GOV REGIONAL PRICES =====
app.get('/api/mandi', async (req, res) => {
  try {
    const { q = '', state = '' } = req.query;
    const prices = await db.listMandiPrices({ q: String(q), state: String(state) });
    return res.json(prices);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load mandi prices' });
  }
});

app.get('/api/gov-prices', async (req, res) => {
  try {
    const { state = '', city = '', area = '', commodity = '', condition = 'FAQ (Fair Average Quality)' } = req.query;
    const data = await govPricing.getGovRegionalPrices({
      state: String(state),
      city: String(city),
      area: String(area),
      commodity: String(commodity),
      condition: String(condition)
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to fetch official government prices' });
  }
});

app.get('/api/location/reverse', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ message: 'Valid lat and lon are required' });
    }
    const location = await govPricing.reverseGeocode(lat, lon);
    return res.json(location);
  } catch (err) {
    return res.status(502).json({ message: err.message || 'Could not resolve coordinates to city/state' });
  }
});

app.post('/api/transport/quote', async (req, res) => {
  try {
    const { items = [], deliveryState = '', deliveryCity = '', deliveryArea = '' } = req.body || {};
    let subtotal = 0;
    let firstFarmerState = '';
    let firstFarmerCity = '';

    for (const item of items) {
      const product = await db.getProductById(item.productId || item.id);
      if (!product) continue;
      if (!firstFarmerState && product.regionState) firstFarmerState = product.regionState;
      if (!firstFarmerCity && product.regionCity) firstFarmerCity = product.regionCity;
      const qty = Math.max(1, parseInt(item.qty || item.quantity || 1, 10));
      subtotal += Number(product.price) * qty;
    }

    const quote = govPricing.calculateTransportBreakdown({
      farmerState: firstFarmerState,
      farmerCity: firstFarmerCity,
      deliveryState: String(deliveryState),
      deliveryCity: String(deliveryCity),
      deliveryArea: String(deliveryArea),
      subtotal
    });
    return res.json({
      ...quote,
      originState: firstFarmerState || 'Regional Hub',
      originCity: firstFarmerCity || ''
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to calculate transport quote' });
  }
});

// ===== FARMER DASHBOARD (STRICTLY OWNER-SCOPED) =====
app.get('/api/dashboard/stats', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const stats = await db.getFarmerStats(req.user.id);
    return res.json(stats);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load dashboard stats' });
  }
});

app.get('/api/dashboard/products', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const products = await db.listFarmerProducts(req.user.id);
    return res.json(products);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load your products' });
  }
});

app.get('/api/dashboard/orders', requireAuth, requireRole('farmer'), async (req, res) => {
  try {
    const orders = await db.listOrdersForFarmer(req.user.id);
    return res.json(orders);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Failed to load your orders' });
  }
});

async function start() {
  const { mode } = await db.initDb();
  app.listen(PORT, () => {
    console.log(`AgriTradeHub API running on port ${PORT} (${mode} mode)`);
  });
}

if (require.main === module) {
  start().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, start };
