/* ==========================================================================
   Catamaran Costa Brava — API Client
   Type-safe API layer with caching, retry logic, offline queue, request deduplication
   ========================================================================== */

class ApiClient {
  constructor(options = {}) {
    this.baseUrl = options.baseUrl || '/api';
    this.timeout = options.timeout || 15000;
    this.retryAttempts = options.retryAttempts || 3;
    this.retryDelay = options.retryDelay || 1000;
    this.cache = new Map();
    this.cacheTTL = options.cacheTTL || 5 * 60 * 1000; // 5 minutes
    this.pendingRequests = new Map(); // Request deduplication
    this.offlineQueue = [];
    this.isOnline = navigator.onLine;
    this.authToken = null;
    this.csrfToken = null;
    this.interceptors = {
      request: [],
      response: [],
      error: [],
    };

    this.init();
  }

  init() {
    // Load auth token from storage
    this.authToken = localStorage.getItem('catamaran_auth_token');
    this.csrfToken = this.getCsrfToken();

    // Online/offline detection
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.flushOfflineQueue();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
    });

    // Periodic cache cleanup
    setInterval(() => this.cleanupCache(), 10 * 60 * 1000);
  }

  getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta?.content || null;
  }

  setAuthToken(token) {
    this.authToken = token;
    if (token) {
      localStorage.setItem('catamaran_auth_token', token);
    } else {
      localStorage.removeItem('catamaran_auth_token');
    }
  }

  // ========== INTERCEPTORS ==========

  addRequestInterceptor(fn) {
    this.interceptors.request.push(fn);
  }

  addResponseInterceptor(fn) {
    this.interceptors.response.push(fn);
  }

  addErrorInterceptor(fn) {
    this.interceptors.error.push(fn);
  }

  async runRequestInterceptors(config) {
    for (const fn of this.interceptors.request) {
      config = await fn(config) || config;
    }
    return config;
  }

  async runResponseInterceptors(response) {
    for (const fn of this.interceptors.response) {
      response = await fn(response) || response;
    }
    return response;
  }

  async runErrorInterceptors(error) {
    for (const fn of this.interceptors.error) {
      error = await fn(error) || error;
    }
    throw error;
  }

  // ========== CORE REQUEST ==========

  async request(method, endpoint, data = null, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;

    // Build config
    const config = {
      method: method.toUpperCase(),
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...options.headers,
      },
      credentials: 'same-origin',
      signal: options.signal,
    };

    // Add auth token
    if (this.authToken) {
      config.headers['Authorization'] = `Bearer ${this.authToken}`;
    }

    // Add CSRF token for mutating requests
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(config.method) && this.csrfToken) {
      config.headers['X-CSRF-Token'] = this.csrfToken;
    }

    // Add body
    if (data && ['POST', 'PUT', 'PATCH'].includes(config.method)) {
      config.body = JSON.stringify(data);
    }

    // Query params
    if (options.params) {
      const params = new URLSearchParams();
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, value);
        }
      });
      if (params.toString()) {
        config.url = `${url}?${params.toString()}`;
      }
    } else {
      config.url = url;
    }

    // Run request interceptors
    const finalConfig = await this.runRequestInterceptors(config);

    // Check cache for GET requests
    const cacheKey = this.getCacheKey(finalConfig);
    if (finalConfig.method === 'GET' && options.cache !== false) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return cached;
      }
    }

    // Request deduplication
    const dedupeKey = this.getDedupeKey(finalConfig);
    if (this.pendingRequests.has(dedupeKey)) {
      return this.pendingRequests.get(dedupeKey);
    }

    // Execute request with retry
    const promise = this.executeWithRetry(finalConfig, 0);
    this.pendingRequests.set(dedupeKey, promise);

    try {
      const response = await promise;

      // Run response interceptors
      const processedResponse = await this.runResponseInterceptors(response);

      // Cache successful GET responses
      if (finalConfig.method === 'GET' && options.cache !== false) {
        this.setCache(cacheKey, processedResponse);
      }

      return processedResponse;
    } finally {
      this.pendingRequests.delete(dedupeKey);
    }
  }

  async executeWithRetry(config, attempt) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(config.url, {
        ...config,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
        error.status = response.status;
        error.response = response;
        error.data = await response.json().catch(() => ({}));
        throw error;
      }

      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        return await response.json();
      }
      return await response.text();
    } catch (error) {
      clearTimeout(timeoutId);

      // Don't retry on abort or client errors (4xx)
      if (error.name === 'AbortError' || (error.status >= 400 && error.status < 500)) {
        throw error;
      }

      // Retry on network errors or server errors (5xx)
      if (attempt < this.retryAttempts - 1) {
        const delay = this.retryDelay * Math.pow(2, attempt); // Exponential backoff
        await this.sleep(delay);
        return this.executeWithRetry(config, attempt + 1);
      }

      // Queue for offline if network error
      if (!this.isOnline && error.name === 'TypeError') {
        this.queueOfflineRequest(config);
        throw new Error('Request queued for when online');
      }

      throw error;
    }
  }

  // ========== HTTP METHODS ==========

  get(endpoint, options = {}) {
    return this.request('GET', endpoint, null, options);
  }

  post(endpoint, data, options = {}) {
    return this.request('POST', endpoint, data, options);
  }

  put(endpoint, data, options = {}) {
    return this.request('PUT', endpoint, data, options);
  }

  patch(endpoint, data, options = {}) {
    return this.request('PATCH', endpoint, data, options);
  }

  delete(endpoint, options = {}) {
    return this.request('DELETE', endpoint, null, options);
  }

  // ========== CACHE ==========

  getCacheKey(config) {
    return `cache_${config.method}_${config.url}`;
  }

  getDedupeKey(config) {
    return `dedupe_${config.method}_${config.url}_${config.body || ''}`;
  }

  getFromCache(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  setCache(key, data) {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + this.cacheTTL,
    });
  }

  invalidateCache(pattern) {
    const regex = new RegExp(pattern);
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }
  }

  clearCache() {
    this.cache.clear();
  }

  cleanupCache() {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }

  // ========== OFFLINE QUEUE ==========

  queueOfflineRequest(config) {
    this.offlineQueue.push({
      config,
      timestamp: Date.now(),
      retries: 0,
    });
    this.saveOfflineQueue();
  }

  saveOfflineQueue() {
    try {
      localStorage.setItem('catamaran_offline_queue', JSON.stringify(this.offlineQueue));
    } catch (e) {
      console.warn('[ApiClient] Failed to save offline queue:', e);
    }
  }

  loadOfflineQueue() {
    try {
      const stored = localStorage.getItem('catamaran_offline_queue');
      this.offlineQueue = stored ? JSON.parse(stored) : [];
    } catch (e) {
      this.offlineQueue = [];
    }
  }

  async flushOfflineQueue() {
    if (!this.isOnline || this.offlineQueue.length === 0) return;

    const queue = [...this.offlineQueue];
    this.offlineQueue = [];

    for (const item of queue) {
      try {
        await this.request(item.config.method, item.config.url.replace(this.baseUrl, ''), JSON.parse(item.config.body || 'null'), {
          headers: item.config.headers,
        });
      } catch (error) {
        // Re-queue if still fails
        if (item.retries < 3) {
          item.retries++;
          this.offlineQueue.push(item);
        }
      }
    }

    this.saveOfflineQueue();
  }

  // ========== UTILITIES ==========

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ========== SPECIALIZED METHODS ==========

  // Authentication
  async login(email, password) {
    const response = await this.post('/auth/login', { email, password });
    if (response.token) {
      this.setAuthToken(response.token);
    }
    return response;
  }

  async register(userData) {
    const response = await this.post('/auth/register', userData);
    if (response.token) {
      this.setAuthToken(response.token);
    }
    return response;
  }

  async logout() {
    try {
      await this.post('/auth/logout');
    } finally {
      this.setAuthToken(null);
    }
  }

  async refreshToken() {
    const response = await this.post('/auth/refresh');
    if (response.token) {
      this.setAuthToken(response.token);
    }
    return response;
  }

  async getProfile() {
    return this.get('/user/profile', { cache: false });
  }

  async updateProfile(data) {
    const response = await this.patch('/user/profile', data);
    this.invalidateCache('/user/profile');
    return response;
  }

  // Booking
  async getAvailability(experienceId, date) {
    return this.get(`/booking/availability/${experienceId}`, {
      params: { date },
      cache: true,
    });
  }

  async createBooking(bookingData) {
    const response = await this.post('/booking', bookingData);
    this.invalidateCache('/booking');
    return response;
  }

  async getBooking(bookingId) {
    return this.get(`/booking/${bookingId}`, { cache: false });
  }

  async cancelBooking(bookingId) {
    const response = await this.delete(`/booking/${bookingId}`);
    this.invalidateCache('/booking');
    return response;
  }

  async getUserBookings() {
    return this.get('/booking/user', { cache: false });
  }

  // Experiences
  async getExperiences() {
    return this.get('/experiences', { cache: true });
  }

  async getExperience(id) {
    return this.get(`/experiences/${id}`, { cache: true });
  }

  // Contact
  async sendContactForm(formData) {
    return this.post('/contact', formData, { cache: false });
  }

  async sendNewsletter(email) {
    return this.post('/newsletter', { email }, { cache: false });
  }

  // Payments
  async createPaymentIntent(amount, currency, bookingId) {
    return this.post('/payment/intent', { amount, currency, bookingId });
  }

  async confirmPayment(paymentIntentId) {
    return this.post('/payment/confirm', { paymentIntentId });
  }

  // Health check
  async healthCheck() {
    return this.get('/health', { cache: false });
  }

  // File upload
  async uploadFile(file, endpoint = '/upload', onProgress) {
    const formData = new FormData();
    formData.append('file', file);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${this.baseUrl}${endpoint}`);
      xhr.setRequestHeader('Authorization', `Bearer ${this.authToken}`);

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(e.loaded / e.total);
        }
      });

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      };

      xhr.onerror = () => reject(new Error('Upload failed'));
      xhr.send(formData);
    });
  }

  // Batch requests
  async batch(requests) {
    return this.post('/batch', { requests });
  }

  // Webhook handling
  async registerWebhook(url, events) {
    return this.post('/webhooks', { url, events });
  }

  async unregisterWebhook(id) {
    return this.delete(`/webhooks/${id}`);
  }
}

// Singleton instance
const apiClient = new ApiClient({
  baseUrl: '/api',
  timeout: 15000,
  retryAttempts: 3,
  cacheTTL: 5 * 60 * 1000,
});

// Add default interceptors
apiClient.addRequestInterceptor(async (config) => {
  // Add request timestamp
  config.headers['X-Request-Time'] = new Date().toISOString();
  return config;
});

apiClient.addResponseInterceptor(async (response) => {
  // Update CSRF token if returned
  const newCsrf = response.headers?.get('X-CSRF-Token');
  if (newCsrf) {
    apiClient.csrfToken = newCsrf;
  }
  return response;
});

apiClient.addErrorInterceptor(async (error) => {
  // Handle 401 - redirect to login
  if (error.status === 401) {
    apiClient.setAuthToken(null);
    window.dispatchEvent(new CustomEvent('auth:unauthorized'));
  }

  // Handle 429 - rate limited
  if (error.status === 429) {
    const retryAfter = error.response?.headers?.get('Retry-After');
    if (retryAfter) {
      await new Promise(r => setTimeout(r, parseInt(retryAfter) * 1000));
      // Could retry automatically here
    }
  }

  return error;
});

// Auto-initialize offline queue
document.addEventListener('DOMContentLoaded', () => {
  apiClient.loadOfflineQueue();
});

// Export
window.ApiClient = apiClient;
export { ApiClient, apiClient };