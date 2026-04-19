import axios from 'axios';

const API_BASE_URL = 'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Materials
export const getMaterials = () => api.get('/materials');
export const createMaterial = (data: { name: string; sku?: string; spec?: string; brand?: string; type?: string; stockQty?: number }) => 
  api.post('/materials', data);
export const deleteMaterial = (id: string) => api.delete(`/materials/${id}`);
export const updateMaterial = (id: string, data: { name: string; sku?: string; spec?: string; brand?: string; type?: string }) =>
  api.put(`/materials/${id}`, data);

// Brands (unique brands from materials)
export const getBrands = () => api.get('/brands');

// Types (unique types from materials)
export const getTypes = () => api.get('/types');

// BOM
export const getBOMs = () => api.get('/boms');
export const createBOM = (data: { productName: string; version?: string; isTemplate?: boolean; items: Array<{ materialId: string; quantity: number }> }) => 
  api.post('/boms', data);

// Orders
export const getOrders = () => api.get('/orders');
export const createOrder = (data: { items?: Array<{ productName: string; quantity: number; bomId: string | null }>; productName?: string; quantity?: number; bomId?: string; customerName?: string; customerRequirements?: string }) => 
  api.post('/orders', data);
export const fulfillOrder = (id: string) => api.post(`/orders/${id}/fulfill`);
export const cancelOrder = (id: string) => api.post(`/orders/${id}/cancel`);
export const updateOrder = (id: string, data: { customerName?: string; customerRequirements?: string; items?: Array<{ productName: string; quantity: number; bomId: string | null }> }) => api.put(`/orders/${id}`, data);

// Order Items
export const updateOrderItemStatus = (id: string, status: string) => api.put(`/order-items/${id}/status`, { status });
export const fulfillOrderItem = (id: string) => api.post(`/order-items/${id}/fulfill`);
export const lockInventory = (id: string) => api.post(`/order-items/${id}/lock-inventory`);
export const unlockInventory = (id: string) => api.post(`/order-items/${id}/unlock-inventory`);

// Inventory
export const inventoryIn = (data: { materialId: string; changeQty: number }) => 
  api.post('/inventory/in', data);
export const inventoryOut = (data: { materialId: string; changeQty: number }) => 
  api.post('/inventory/out', data);
export const getInventoryLogs = () => api.get('/inventory/logs');

// Material Reservations
export const getMaterialReservations = () => api.get('/material-reservations');
export const deleteMaterialReservation = (id: string) => api.delete(`/material-reservations/${id}`);

// Finished Products
export const addFinishedProduct = (data: { productName: string; quantity: number }) => 
  api.post('/finished-products', data);

export default api;
