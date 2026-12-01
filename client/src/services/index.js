import { api, API_URL, uploadFile } from './api.js'

export const contactService = {
  list: (params) => api.get('/contacts', params),
  get: (id) => api.get(`/contacts/${id}`),
  create: (data) => api.post('/contacts', data),
  update: (id, data) => api.put(`/contacts/${id}`, data),
  remove: (id) => api.delete(`/contacts/${id}`),
  convert: (id, data) => api.post(`/contacts/${id}/convert`, data),
  addInteraction: (id, data) => api.post(`/contacts/${id}/interactions`, data),
  removeInteraction: (interactionId) => api.delete(`/interactions/${interactionId}`),
  followUps: (params) => api.get('/contacts/follow-ups', params),
  import: (data) => api.post('/contacts/import', data),
  activity: (id) => api.get(`/contacts/${id}/activity`),
}

export const documentService = {
  list: (contactId) => api.get(`/contacts/${contactId}/documents`),
  upload: (contactId, file, { category, onProgress } = {}) =>
    uploadFile(`/contacts/${contactId}/documents${category ? `?category=${encodeURIComponent(category)}` : ''}`, file, onProgress),
  remove: (id) => api.delete(`/documents/${id}`),
  url: (id, inline = false) => `${API_URL}/documents/${id}${inline ? '?inline=1' : ''}`,
}

export const catalogService = {
  list: (all = false) => api.get('/catalog', all ? { all: 1 } : undefined),
  create: (data) => api.post('/catalog', data),
  update: (id, data) => api.put(`/catalog/${id}`, data),
  remove: (id) => api.delete(`/catalog/${id}`),
}

export const templateService = {
  list: () => api.get('/templates'),
  create: (data) => api.post('/templates', data),
  update: (id, data) => api.put(`/templates/${id}`, data),
  remove: (id) => api.delete(`/templates/${id}`),
}

export const searchService = {
  search: (q) => api.get('/search', { q }),
}

export const statsService = {
  get: (months) => api.get('/stats', { months }),
}

export const activityService = {
  list: (params) => api.get('/activity', params),
}

export const teamService = {
  list: () => api.get('/team'),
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
  digestPreview: () => api.post('/me/digest-preview'),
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

export const tagService = {
  list: () => api.get('/tags'),
  create: (data) => api.post('/tags', data),
  update: (id, data) => api.put(`/tags/${id}`, data),
  remove: (id) => api.delete(`/tags/${id}`),
}

export const pushService = {
  status: () => api.get('/me/push'),
  subscribe: (subscription) => api.post('/me/push', { subscription }),
  unsubscribe: (endpoint) => api.post('/me/push/unsubscribe', { endpoint }),
  test: () => api.post('/me/push/test'),
}

export const calendarService = {
  status: () => api.get('/me/calendar'),
  create: () => api.post('/me/calendar'),
  revoke: () => api.delete('/me/calendar'),
}
