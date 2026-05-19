import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({ baseURL: BASE_URL });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('flamingo_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401 && window.location.pathname.startsWith('/admin')) {
      localStorage.removeItem('flamingo_token');
      window.location.href = '/admin/login';
    }
    return Promise.reject(err);
  }
);

// Products
export const getProducts = (params?: Record<string, string>) =>
  api.get('/products', { params }).then(r => r.data);

export const getProduct = (id: number) =>
  api.get(`/products/${id}`).then(r => r.data);

export const createProduct = (data: any) =>
  api.post('/products', data).then(r => r.data);

export const updateProduct = (id: number, data: any) =>
  api.put(`/products/${id}`, data).then(r => r.data);

export const deleteProduct = (id: number) =>
  api.delete(`/products/${id}`).then(r => r.data);

export const getCategories = () =>
  api.get('/products/meta/categories').then(r => r.data);

export const getColors = () =>
  api.get('/products/meta/colors').then(r => r.data as { hex: string; name: string }[]);

// Color palette (admin)
export const getPalette = () =>
  api.get('/colors').then(r => r.data as { id: number; hex: string; name: string }[]);

export const addColor = (hex: string, name: string) =>
  api.post('/colors', { hex, name }).then(r => r.data as { id: number; hex: string; name: string });

export const removeColor = (id: number) =>
  api.delete(`/colors/${id}`).then(r => r.data);

// Customers
export const getCustomers = (params?: Record<string, string>) =>
  api.get('/customers', { params }).then(r => r.data);

export const getCustomer = (id: number) =>
  api.get(`/customers/${id}`).then(r => r.data);

export const createCustomer = (data: any) =>
  api.post('/customers', data).then(r => r.data);

export const updateCustomer = (id: number, data: any) =>
  api.put(`/customers/${id}`, data).then(r => r.data);

export const deleteCustomer = (id: number) =>
  api.delete(`/customers/${id}`).then(r => r.data);

export const getCustomerOrders = (id: number) =>
  api.get(`/customers/${id}/orders`).then(r => r.data);

// Orders
export const getOrders = (params?: Record<string, string>) =>
  api.get('/orders', { params }).then(r => r.data);

export const getOrder = (id: number) =>
  api.get(`/orders/${id}`).then(r => r.data);

export const createOrder = (data: any) =>
  api.post('/orders', data).then(r => r.data);

export const updateOrder = (id: number, data: any) =>
  api.put(`/orders/${id}`, data).then(r => r.data);

export const deleteOrder = (id: number) =>
  api.delete(`/orders/${id}`).then(r => r.data);

export const getMonthlyRevenue = () =>
  api.get('/orders/revenue/monthly').then(r => r.data as { year: number; month: number; total: number }[]);

// Auth
export const login = (username: string, password: string) =>
  api.post('/auth/login', { username, password }).then(r => r.data);

// Upload
export const uploadImage = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post('/upload/image', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
};

export const uploadImages = (files: File[]) => {
  const fd = new FormData();
  files.forEach(f => fd.append('files', f));
  return api.post('/upload/images', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
};

export const uploadVideo = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post('/upload/video', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
};
