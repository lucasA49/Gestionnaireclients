import { api } from './api.js'

export const clientService = {
  getAll: () => api.get('/clients'),
  getById: (id) => api.get(`/clients/${id}`),
  create: (data) => api.post('/clients', data),
  update: (id, data) => api.put(`/clients/${id}`, data),
  remove: (id) => api.delete(`/clients/${id}`),
  getInteractions: (id) => api.get(`/clients/${id}/interactions`),
  addInteraction: (id, data) => api.post(`/clients/${id}/interactions`, data),
}
