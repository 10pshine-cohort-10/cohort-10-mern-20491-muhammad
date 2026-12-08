import axios from 'axios'

const TOKEN_KEY = 'notes-app-token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest = /\/auth\/(login|register)$/.test(error.config?.url || '')
    if (error.response?.status === 401 && !isAuthRequest) {
      sessionStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event('auth:expired'))
    }
    return Promise.reject(error)
  },
)

export const getApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error.response) return 'Unable to reach the server. Check your connection and try again.'
  return error.response.data?.message || fallback
}

export const saveToken = (token) => sessionStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY)
export const hasToken = () => Boolean(sessionStorage.getItem(TOKEN_KEY))

export const authApi = {
  register: async (details) => (await api.post('/auth/register', details)).data.data,
  login: async (credentials) => (await api.post('/auth/login', credentials)).data.data,
  currentUser: async () => (await api.get('/auth/me')).data.data.user,
}

export const notesApi = {
  list: async () => (await api.get('/notes')).data.data,
  create: async (note) => (await api.post('/notes', note)).data.data,
  update: async (id, note) => (await api.patch(`/notes/${id}`, note)).data.data,
  remove: async (id) => api.delete(`/notes/${id}`),
}
