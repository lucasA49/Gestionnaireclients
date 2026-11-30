import { api, API_URL } from './api.js'

export const contactService = {
  list: (params) => api.get('/contacts', params),
  get: (id) => api.get(`/contacts/${id}`),
  create: (data) => api.post('/contacts', data),
  update: (id, data) => api.put(`/contacts/${id}`, data),
  remove: (id) => api.delete(`/contacts/${id}`),
  convert: (id, data) => api.post(`/contacts/${id}/convert`, data),
  addInteraction: (id, data) => api.post(`/contacts/${id}/interactions`, data),
  removeInteraction: (interactionId) => api.delete(`/interactions/${interactionId}`),
  followUps: () => api.get('/contacts/follow-ups'),
}

export const quoteService = {
  list: (params) => api.get('/quotes', params),
  get: (id) => api.get(`/quotes/${id}`),
  create: (data) => api.post('/quotes', data),
  update: (id, data) => api.put(`/quotes/${id}`, data),
  remove: (id) => api.delete(`/quotes/${id}`),
  setStatus: (id, status) => api.patch(`/quotes/${id}/status`, { status }),
  duplicate: (id) => api.post(`/quotes/${id}/duplicate`),
  send: (id, data) => api.post(`/quotes/${id}/send`, data),
  pdfUrl: (id, download = false) => `${API_URL}/quotes/${id}/pdf${download ? '?download=1' : ''}`,
}

export const settingsService = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
  testEmail: () => api.post('/settings/test-email'),
}

export const dashboardService = {
  get: () => api.get('/dashboard'),
}

export const authService = {
  me: () => api.get('/auth/me'),
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  updateMe: (data) => api.put('/auth/me', data),
  changePassword: (current_password, new_password) => api.post('/auth/change-password', { current_password, new_password }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  checkToken: (token) => api.post('/auth/check-token', { token }),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
}

export const userService = {
  list: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  remove: (id) => api.delete(`/users/${id}`),
  passwordLink: (id) => api.post(`/users/${id}/password-link`),
}

export const backupService = {
  list: () => api.get('/backups'),
  create: () => api.post('/backups'),
  downloadUrl: (file) => `${API_URL}/backups/${encodeURIComponent(file)}`,
}
