// Client HTTP unique : toute l'application passe par ici pour parler au backend.
// L'authentification repose sur un cookie httpOnly envoyé automatiquement (même origine).
export const API_URL = import.meta.env.VITE_API_URL ?? '/api'

// Événement émis quand la session a expiré : l'application renvoie vers la connexion
export const UNAUTHORIZED_EVENT = 'auth:unauthorized'

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    const err = new Error(error.message ?? `Erreur ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.status === 204 ? null : res.json()
}

const qs = (params = {}) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = p.toString()
  return s ? `?${s}` : ''
}

/**
 * Envoi d'un fichier en corps brut (le nom voyage encodé dans l'en-tête X-File-Name).
 * XMLHttpRequest plutôt que fetch : permet d'afficher la progression.
 */
export function uploadFile(path, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_URL}${path}`)
    xhr.withCredentials = true
    xhr.setRequestHeader('Content-Type', 'application/octet-stream')
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name))
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      let data = null
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        /* réponse vide */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data)
      if (xhr.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
      const err = new Error(data?.message ?? `Erreur ${xhr.status}`)
      err.status = xhr.status
      reject(err)
    }
    xhr.onerror = () => reject(new Error('Connexion au serveur impossible'))
    xhr.send(file)
  })
}

export const api = {
  get: (path, params) => request(`${path}${qs(params)}`),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
}
