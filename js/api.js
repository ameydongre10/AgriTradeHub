const DEFAULT_PROD_API = 'https://agritradehub-6pr2.onrender.com/api';

function resolveApiBase() {
  const override = localStorage.getItem('ath_api_url');
  if (override) return override;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return 'http://localhost:5000/api';
  }
  return DEFAULT_PROD_API;
}

const API = {
  BASE: resolveApiBase(),
  TOKEN_KEY: 'ath_token',
  USER_KEY: 'ath_user',

  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  getUser() {
    const u = localStorage.getItem(this.USER_KEY);
    try {
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  },

  setAuth(token, user) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
  },

  clearAuth() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  },

  isAuthenticated() {
    return !!this.getToken();
  },

  headers(extra = {}) {
    const h = { 'Content-Type': 'application/json', ...extra };
    const t = this.getToken();
    if (t) h['Authorization'] = `Bearer ${t}`;
    return h;
  },

  async request(method, path, body = null) {
    const opts = { method, headers: this.headers() };
    if (body !== null) opts.body = JSON.stringify(body);
    const res = await fetch(`${this.BASE}${path}`, opts);
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }
    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  get(path) { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body) { return this.request('PUT', path, body); },
  del(path) { return this.request('DELETE', path); },

  // Auth
  async login(email, password) {
    const data = await this.post('/auth/login', { email, password });
    this.setAuth(data.token, data.user);
    return data.user;
  },

  async register(userData) {
    const data = await this.post('/auth/register', userData);
    this.setAuth(data.token, data.user);
    return data.user;
  },

  logout() {
    this.clearAuth();
    window.location.href = 'index.html';
  },

  // Products
  async getProducts(params = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return this.get(`/products${q ? '?' + q : ''}`);
  },

  async getProduct(id) {
    return this.get(`/products/${id}`);
  },

  async createProduct(product) {
    return this.post('/products', product);
  },

  async updateProduct(id, product) {
    return this.put(`/products/${id}`, product);
  },

  async deleteProduct(id) {
    return this.del(`/products/${id}`);
  },

  // Cart
  async getCart() {
    return this.get('/cart');
  },

  async addToCart(productId, quantity = 1) {
    return this.post('/cart', { productId, quantity });
  },

  async updateCartItem(productId, quantity) {
    return this.put('/cart', { productId, quantity });
  },

  async removeFromCart(productId) {
    return this.del(`/cart/${productId}`);
  },

  // Orders
  async placeOrder(orderData) {
    return this.post('/orders', orderData);
  },

  async getOrders() {
    return this.get('/orders');
  },

  async getOrder(id) {
    return this.get(`/orders/${id}`);
  },

  async updateOrderStatus(id, status) {
    return this.put(`/orders/${id}/status`, { status });
  },

  async payOrder(id, paymentMethod) {
    return this.post(`/orders/${id}/pay`, { paymentMethod });
  },

  async getTransportQuote(payload) {
    return this.post('/transport/quote', payload);
  },

  // Reviews
  async getReviews(productId) {
    return this.get(`/products/${productId}/reviews`);
  },

  async addReview(productId, review) {
    return this.post(`/products/${productId}/reviews`, review);
  },

  // Mandi & Official Government Regional Prices
  async getMandiPrices(params = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return this.get(`/mandi${q ? '?' + q : ''}`);
  },

  async getGovPrices(params = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    const q = new URLSearchParams(clean).toString();
    return this.get(`/gov-prices${q ? '?' + q : ''}`);
  },

  async reverseGeocode(lat, lon) {
    return this.get(`/location/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
  },

  // Dashboard (owner-scoped)
  async getDashboardStats() {
    return this.get('/dashboard/stats');
  },

  async getMyProducts() {
    return this.get('/dashboard/products');
  },

  async getMyOrders() {
    return this.get('/dashboard/orders');
  }
};

// Public read-only fallback data if backend is cold-starting/offline
const MOCK = {
  products: [
    { id: 1, name: 'Organic Basmati Rice', farmer: 'Rajesh Kumar', price: 85, unit: 'kg', rating: 4.5, reviews: 2, image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop', category: 'grains', stock: 500, visibility: 'public', description: 'Premium quality organic basmati rice grown in the foothills of Himalayas.' },
    { id: 2, name: 'Fresh Alphonso Mangoes', farmer: 'Rajesh Kumar', price: 120, unit: 'kg', rating: 4.8, reviews: 1, image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=400&h=300&fit=crop', category: 'fruits', stock: 200, visibility: 'public', description: 'Sweet and juicy Alphonso mangoes straight from the farm.' },
    { id: 3, name: 'Green Vegetables Bundle', farmer: 'Anita Deshmukh', price: 45, unit: 'bundle', rating: 4.3, reviews: 1, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop', category: 'vegetables', stock: 300, visibility: 'public', description: 'Freshly harvested seasonal green vegetables.' },
    { id: 4, name: 'Cold Pressed Mustard Oil', farmer: 'Rajesh Kumar', price: 210, unit: 'litre', rating: 4.6, reviews: 0, image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop', category: 'oils', stock: 150, visibility: 'public', description: 'Pure cold-pressed mustard oil with authentic flavor.' }
  ],
  mandiPrices: [
    { commodity: 'Wheat', market: 'Azadpur Mandi', state: 'Delhi', minPrice: 2150, maxPrice: 2450, modalPrice: 2300, trend: 'up' },
    { commodity: 'Rice (Paddy)', market: 'Mandi Gobindgarh', state: 'Punjab', minPrice: 1950, maxPrice: 2250, modalPrice: 2100, trend: 'stable' },
    { commodity: 'Potato', market: 'Agra Mandi', state: 'UP', minPrice: 850, maxPrice: 1100, modalPrice: 950, trend: 'down' },
    { commodity: 'Onion', market: 'Lasalgaon', state: 'Maharashtra', minPrice: 1450, maxPrice: 1750, modalPrice: 1600, trend: 'up' },
    { commodity: 'Tomato', market: 'Kolar', state: 'Karnataka', minPrice: 1200, maxPrice: 1600, modalPrice: 1400, trend: 'down' }
  ]
};
