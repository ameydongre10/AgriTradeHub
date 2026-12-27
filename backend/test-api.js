const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDbPath = path.join(os.tmpdir(), `agritradehub-test-${Date.now()}.json`);
process.env.LOCAL_DB_PATH = tempDbPath;
process.env.JWT_SECRET = 'test-secret-key';

const db = require('./db');
const { app } = require('./server');

async function runTests() {
  await db.initDb();
  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api`;

  async function api(method, route, body, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${base}${route}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  try {
    // 1. Health check
    const health = await api('GET', '/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    // 2. Login as Farmer 1 (Rajesh), Farmer 2 (Anita), and Buyer (Priya)
    const rajeshLogin = await api('POST', '/auth/login', { email: 'rajesh@farm.com', password: 'demo123' });
    assert.equal(rajeshLogin.status, 200);
    assert.equal(rajeshLogin.data.user.role, 'farmer');

    const anitaLogin = await api('POST', '/auth/login', { email: 'anita@farm.com', password: 'demo123' });
    assert.equal(anitaLogin.status, 200);

    const priyaLogin = await api('POST', '/auth/login', { email: 'priya@buyer.com', password: 'demo123' });
    assert.equal(priyaLogin.status, 200);
    assert.equal(priyaLogin.data.user.role, 'customer');

    const rajeshToken = rajeshLogin.data.token;
    const anitaToken = anitaLogin.data.token;
    const priyaToken = priyaLogin.data.token;

    // 3. Buyer cannot create a product
    const buyerCreate = await api('POST', '/products', { name: 'Hack Wheat', price: 50, stock: 10 }, priyaToken);
    assert.equal(buyerCreate.status, 403);

    // 4. Farmer Rajesh creates a private product (default visibility = private)
    const created = await api(
      'POST',
      '/products',
      { name: 'Rajesh Secret Saffron', price: 950, unit: 'kg', category: 'spices', stock: 15 },
      rajeshToken
    );
    assert.equal(created.status, 201);
    assert.equal(created.data.visibility, 'private');
    const secretId = created.data.id;

    // 4b. Adding Wheat without an image URL auto-assigns wheat.jpg (NOT rice)
    const wheatRes = await api(
      'POST',
      '/products',
      { name: 'Organic Wheat', price: 32, unit: 'kg', category: 'grains', stock: 200 },
      rajeshToken
    );
    assert.equal(wheatRes.status, 201);
    assert.equal(wheatRes.data.image, 'images/crops/wheat.jpg');
    await api('DELETE', `/products/${wheatRes.data.id}`, null, rajeshToken);

    // 5. Public catalog hides Rajesh's private product from unauthenticated, Anita, and Priya
    const anonProducts = await api('GET', '/products');
    assert.equal(anonProducts.data.some(p => p.id === secretId), false);

    const priyaProducts = await api('GET', '/products', null, priyaToken);
    assert.equal(priyaProducts.data.some(p => p.id === secretId), false);

    const anitaProducts = await api('GET', '/products', null, anitaToken);
    assert.equal(anitaProducts.data.some(p => p.id === secretId), false);

    // 6. Direct detail, cart, edit, delete by non-owners are rejected (403)
    const priyaDetail = await api('GET', `/products/${secretId}`, null, priyaToken);
    assert.equal(priyaDetail.status, 403);

    const priyaCart = await api('POST', '/cart', { productId: secretId, quantity: 1 }, priyaToken);
    assert.equal(priyaCart.status, 403);

    const anitaDash = await api('GET', '/dashboard/products', null, anitaToken);
    assert.equal(anitaDash.data.some(p => p.id === secretId), false);

    const anitaEdit = await api('PUT', `/products/${secretId}`, { name: 'Stolen', price: 1, stock: 1 }, anitaToken);
    assert.equal(anitaEdit.status, 403);

    const anitaDelete = await api('DELETE', `/products/${secretId}`, null, anitaToken);
    assert.equal(anitaDelete.status, 403);

    // 7. Rajesh sees his own private product in dashboard and products
    const rajeshDash = await api('GET', '/dashboard/products', null, rajeshToken);
    assert.equal(rajeshDash.data.some(p => p.id === secretId), true);

    const rajeshDetail = await api('GET', `/products/${secretId}`, null, rajeshToken);
    assert.equal(rajeshDetail.status, 200);

    // 8. Rajesh publishes the product -> Priya can now see and order it
    const publish = await api('PUT', `/products/${secretId}`, { visibility: 'public' }, rajeshToken);
    assert.equal(publish.status, 200);
    assert.equal(publish.data.visibility, 'public');

    const priyaProductsAfter = await api('GET', '/products', null, priyaToken);
    assert.equal(priyaProductsAfter.data.some(p => p.id === secretId), true);

    const orderRes = await api(
      'POST',
      '/orders',
      {
        items: [{ productId: secretId, qty: 2 }],
        paymentMethod: 'COD',
        deliveryState: 'Maharashtra',
        deliveryCity: 'Pune',
        deliveryArea: 'Kothrud'
      },
      priyaToken
    );
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.status, 'pending');
    assert.equal(orderRes.data.paymentMethod, 'COD');
    assert.equal(orderRes.data.paymentStatus, 'pending_cod');
    assert.equal(orderRes.data.farmerPayout, 1900);
    assert.equal(orderRes.data.platformFee, 25);
    assert.equal(orderRes.data.transportFee > 0, true);
    assert.equal(Boolean(orderRes.data.warehouseName), true);

    // 8a-2. Order request is immediately visible in Farmer Rajesh's dashboard orders
    const rajeshOrders = await api('GET', '/dashboard/orders', null, rajeshToken);
    assert.equal(rajeshOrders.status, 200);
    assert.equal(rajeshOrders.data.some(o => o.id === orderRes.data.id), true);

    // 8a-3. Farmer progresses order through shipped -> out_for_delivery -> delivered
    const shipRes = await api('PUT', `/orders/${orderRes.data.id}/status`, { status: 'shipped' }, rajeshToken);
    assert.equal(shipRes.status, 200);
    assert.equal(shipRes.data.status, 'shipped');

    const ofdRes = await api('PUT', `/orders/${orderRes.data.id}/status`, { status: 'out_for_delivery' }, rajeshToken);
    assert.equal(ofdRes.status, 200);
    assert.equal(ofdRes.data.status, 'out_for_delivery');

    // 8b. Customer can pay a pending COD order via UPI
    const payRes = await api('POST', `/orders/${orderRes.data.id}/pay`, { paymentMethod: 'UPI' }, priyaToken);
    assert.equal(payRes.status, 200);
    assert.equal(payRes.data.paymentStatus, 'paid');
    assert.equal(payRes.data.paymentMethod, 'UPI');

    // 8c. Official gov regional pricing and transport quote endpoints
    const govRes = await api('GET', '/gov-prices?state=Maharashtra&commodity=Tomato');
    assert.equal(govRes.status, 200);
    assert.equal(govRes.data.records.length > 0, true);

    const quoteRes = await api('POST', '/transport/quote', {
      items: [{ productId: secretId, qty: 1 }],
      deliveryState: 'Maharashtra',
      deliveryCity: 'Pune'
    });
    assert.equal(quoteRes.status, 200);
    assert.equal(quoteRes.data.platformFee, 19);

    // 9. Farmer cannot buy products (cart/orders are customer-only)
    const farmerCart = await api('POST', '/cart', { productId: secretId, quantity: 1 }, anitaToken);
    assert.equal(farmerCart.status, 403);

    const farmerOrder = await api('POST', '/orders', { items: [{ productId: secretId, qty: 1 }] }, anitaToken);
    assert.equal(farmerOrder.status, 403);

    // 10. Mandi prices endpoint works
    const mandi = await api('GET', '/mandi?state=Punjab');
    assert.equal(mandi.status, 200);
    assert.equal(mandi.data.length > 0, true);

    // 11. Rajesh can delete his product
    const del = await api('DELETE', `/products/${secretId}`, null, rajeshToken);
    assert.equal(del.status, 200);

    console.log('ALL BACKEND TESTS PASSED (11/11 scenarios verified)');
  } finally {
    server.close();
    if (fs.existsSync(tempDbPath)) fs.unlinkSync(tempDbPath);
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
