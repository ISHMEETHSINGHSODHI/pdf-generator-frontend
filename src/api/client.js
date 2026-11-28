import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api/v1',
})

/** Turn an axios error into { message, fieldErrors } for display. */
export function parseError(err) {
  const data = err?.response?.data
  if (data instanceof Blob) {
    return { message: 'Request failed.', fieldErrors: {} }
  }
  if (data && typeof data === 'object') {
    if (data.detail) return { message: String(data.detail), fieldErrors: {} }
    const fields = data.errors || data.layout || data
    if (fields && typeof fields === 'object') {
      return { message: 'Please fix the highlighted problems.', fieldErrors: fields }
    }
  }
  if (err?.response?.status === 429) return { message: 'Too many requests, slow down a little.', fieldErrors: {} }
  if (!err?.response) return { message: 'Cannot reach the server. Is Django running on port 8000?', fieldErrors: {} }
  return { message: `Request failed (${err.response.status}).`, fieldErrors: {} }
}

/** Blob error bodies (preview endpoint) need decoding before parseError. */
export async function parseBlobError(err) {
  const data = err?.response?.data
  if (data instanceof Blob) {
    try {
      err.response.data = JSON.parse(await data.text())
    } catch {
      /* not JSON */
    }
  }
  return parseError(err)
}

export const Api = {
  pageSizes: () => api.get('/page-sizes/').then((r) => r.data),
  fonts: () => api.get('/fonts/').then((r) => r.data),

  listTemplates: (params) => api.get('/templates/', { params }).then((r) => r.data),
  getTemplate: (id) => api.get(`/templates/${id}/`).then((r) => r.data),
  createTemplate: (body) => api.post('/templates/', body).then((r) => r.data),
  updateTemplate: (id, body) => api.patch(`/templates/${id}/`, body).then((r) => r.data),
  deleteTemplate: (id) => api.delete(`/templates/${id}/`),
  duplicateTemplate: (id, name) => api.post(`/templates/${id}/duplicate/`, name ? { name } : {}).then((r) => r.data),
  archiveTemplate: (id) => api.post(`/templates/${id}/archive/`).then((r) => r.data),
  publishTemplate: (id) => api.post(`/templates/${id}/publish/`).then((r) => r.data),
  versions: (id) => api.get(`/templates/${id}/versions/`).then((r) => r.data),
  schema: (id, draft = false) => api.get(`/templates/${id}/schema/`, { params: draft ? { draft: 1 } : {} }).then((r) => r.data),
  preview: (id, body) =>
    api.post(`/templates/${id}/preview/`, body, { responseType: 'blob' }).then((r) => ({
      blob: r.data,
      contentType: r.headers['content-type'],
      renderMs: r.headers['x-render-ms'],
      warnings: r.headers['x-warnings'],
    })),

  listAssets: () => api.get('/assets/', { params: { page_size: 200 } }).then((r) => r.data),
  uploadAsset: (file) => {
    const form = new FormData()
    form.append('file', file)
    return api.post('/assets/', form).then((r) => r.data)
  },
  deleteAsset: (id) => api.delete(`/assets/${id}/`),

  generate: (slug, body) => api.post(`/generate/${slug}/`, body).then((r) => r.data),
}
