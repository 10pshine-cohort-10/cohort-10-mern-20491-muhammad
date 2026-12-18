import axios from 'axios'

/** @typedef {'plain' | 'rich'} NoteContentFormat */
/** @typedef {{_id: string, title: string, content: string, contentFormat: NoteContentFormat, user: string, createdAt: string, updatedAt: string}} NoteData */
/** @typedef {{title: string, content: string, contentFormat: NoteContentFormat}} NoteSavePayload */
/** @typedef {{success: boolean, data: NoteData}} NoteApiResponse */
/** @typedef {{_id: string, name: string, email: string}} AuthUser */
/** @typedef {{token: string, user: AuthUser}} AuthResult */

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

/** @param {import('axios').AxiosError<{message?: string}>} error @param {string} [fallback] @returns {string} */
/** @param {unknown} error @param {string} [fallback] @returns {string} */
export const getApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!axios.isAxiosError(error) || !error.response) return 'Unable to reach the server. Check your connection and try again.'
  return error.response.data?.message || fallback
}

/** @param {string} token @returns {void} */
export const saveToken = (token) => sessionStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY)
export const hasToken = () => Boolean(sessionStorage.getItem(TOKEN_KEY))

export const authApi = {
  /** @param {{name: string, email: string, password: string}} details @returns {Promise<AuthResult>} */
  register: async (details) => (await api.post('/auth/register', details)).data.data,
  /** @param {{email: string, password: string}} credentials @returns {Promise<AuthResult>} */
  login: async (credentials) => (await api.post('/auth/login', credentials)).data.data,
  /** @returns {Promise<AuthUser>} */
  currentUser: async () => (await api.get('/auth/me')).data.data.user,
}

export const notesApi = {
  /** @returns {Promise<NoteData[]>} */
  list: async () => (await api.get('/notes')).data.data,
  /** @param {NoteSavePayload} note @returns {Promise<NoteData>} */
  create: async (note) => (await api.post('/notes', note)).data.data,
  /** @param {string} id @param {NoteSavePayload} note @returns {Promise<NoteData>} */
  update: async (id, note) => (await api.patch(`/notes/${id}`, note)).data.data,
  /** @param {string} id */
  remove: async (id) => api.delete(`/notes/${id}`),
}
