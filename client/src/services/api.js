import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Interceptor para añadir token y locationId
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('session_token')
  const locationId = localStorage.getItem('ghl_location_id')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  if (locationId) {
    config.headers['X-Location-Id'] = locationId
    // También añadir a los params si es GET
    if (config.method === 'get') {
      config.params = { ...config.params, locationId }
    }
  }

  return config
})

// API de Sesiones
export const sessionsApi = {
  getAll: () => api.get('/sessions'),
  get: (name) => api.get(`/sessions/${name}`),
  create: (data) => api.post('/sessions', data),
  getQR: (name) => api.get(`/sessions/${name}/qr`),
  start: (name) => api.post(`/sessions/${name}/start`),
  stop: (name) => api.post(`/sessions/${name}/stop`),
  delete: (name) => api.delete(`/sessions/${name}`),
  sync: () => api.post('/sessions/sync'),
}

// API de Agentes
export const agentsApi = {
  getAll: () => api.get('/agents'),
  get: (id) => api.get(`/agents/${id}`),
  create: (data) => api.post('/agents', data),
  update: (id, data) => api.put(`/agents/${id}`, data),
  delete: (id) => api.delete(`/agents/${id}`),
  assign: (id, sessionData) => api.post(`/agents/${id}/assign`, sessionData),
  unassign: (id) => api.delete(`/agents/${id}/assign`),
  getStats: () => api.get('/agents/stats'),
  syncFromGHL: () => api.post('/agents/sync-ghl'),
}

// API de Logs
export const logsApi = {
  getAll: (params) => api.get('/logs', { params }),
  getStats: (days = 7) => api.get('/logs/stats', { params: { days } }),
}

// API de Test
export const testApi = {
  sendMessage: (data) => api.post('/test/send', data),
  health: () => api.get('/health'),
}

export default api
