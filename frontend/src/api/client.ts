import axios from 'axios'

const BASE = '/api'

export const api = axios.create({ baseURL: BASE })

// ── Types ──────────────────────────────────────────────────────────────────────

export interface SourceChunk {
  text: string
  metadata: Record<string, string>
  similarity: number
}

export interface ChatResponse {
  question: string
  answer: string
  sources: SourceChunk[]
}

export interface UploadResponse {
  message: string
  filename: string
  chunks_created: number
  collection: string
}

export interface StatusResponse {
  uploading: boolean
  vectorizing: boolean
  ready: boolean
}

export interface HealthResponse {
  status: string
  collection: string
  documents_in_db: number
  ready: boolean
}

export interface CollectionStat {
  name: string
  count: number
}

// ── API calls ──────────────────────────────────────────────────────────────────

export const chatApi = {
  ask: (question: string, top_k = 5) =>
    api.post<ChatResponse>('/chat', { question, top_k }),

  upload: (file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData()
    form.append('file', file)
    return api.post<UploadResponse>('/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total))
      },
    })
  },

  reupload: (file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData()
    form.append('file', file)
    return api.post<UploadResponse>('/reupload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total))
      },
    })
  },

  status: () => api.get<StatusResponse>('/status'),

  health: () => api.get<HealthResponse>('/health'),

  collections: () =>
    api.get<{ collections: CollectionStat[] }>('/collections'),

  deleteCollection: (name: string) =>
    api.delete<{ message: string }>(`/collections/${name}`),
}
