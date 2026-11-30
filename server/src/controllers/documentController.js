import { DocumentModel } from '../models/documentModel.js'
import { ContactModel } from '../models/contactModel.js'
import { HttpError } from '../middlewares/errorHandler.js'
import { assertUuid } from '../utils/validate.js'
import { ENUMS } from '../config/enums.js'
import { validateUpload, saveFile, openFile, deleteFile, ALLOWED } from '../services/fileStorage.js'
import { log, contactLabel } from '../services/activityService.js'

async function contactOr404(id) {
  assertUuid(id)
  const contact = await ContactModel.findById(id)
  if (!contact) throw new HttpError(404, 'Contact introuvable')
  return contact
}

async function documentOr404(id) {
  assertUuid(id)
  const doc = await DocumentModel.findByIdWithFile(id)
  if (!doc) throw new HttpError(404, 'Document introuvable')
  return doc
}

// Nom de fichier pour l'en-tête Content-Disposition (RFC 6266 : version ASCII + version UTF-8)
const disposition = (type, name) =>
  `${type}; filename="${name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '') || 'document'}"; filename*=UTF-8''${encodeURIComponent(name)}`

export const documentController = {
  async list(req, res) {
    const contact = await contactOr404(req.params.id)
    res.json(await DocumentModel.findByContact(contact.id))
  },

  /**
   * Envoi d'un fichier : corps brut (application/octet-stream), nom dans l'en-tête X-File-Name
   * (encodé avec encodeURIComponent), catégorie facultative dans ?category=
   */
  async upload(req, res) {
    const contact = await contactOr404(req.params.id)
    const category = req.query.category || null
    if (category && !ENUMS.document_category.includes(category)) throw new HttpError(400, 'Catégorie de document invalide')
    const { name, mime } = validateUpload(req.get('x-file-name'), req.body)

    const stored = await saveFile(req.body)
    let doc
    try {
      doc = await DocumentModel.create({
        contact_id: contact.id,
        original_name: name,
        stored_name: stored,
        mime_type: mime,
        size: req.body.length,
        category,
        uploaded_by: req.user.id,
      })
    } catch (err) {
      await deleteFile(stored) // pas de fichier orphelin si l'enregistrement échoue
      throw err
    }
    await log(req, { action: 'document.upload', entity_type: 'document', entity_id: doc.id, contact_id: contact.id, label: contactLabel(contact), details: name })
    res.status(201).json(doc)
  },

  async download(req, res) {
    const doc = await documentOr404(req.params.id)
    const ext = doc.original_name.split('.').pop().toLowerCase()
    // Affichage dans le navigateur uniquement pour les PDF et images ; tout le reste est téléchargé
    const inline = req.query.inline === '1' && ALLOWED[ext]?.inline
    let stream
    try {
      stream = await openFile(doc.stored_name)
    } catch {
      throw new HttpError(404, 'Fichier introuvable sur le serveur')
    }
    res.set({
      'Content-Type': doc.mime_type,
      'Content-Length': String(doc.size),
      'Content-Disposition': disposition(inline ? 'inline' : 'attachment', doc.original_name),
      'Cache-Control': 'private, no-store',
    })
    stream.on('error', (err) => {
      console.error('[fichiers] lecture impossible :', err.message)
      res.destroy()
    })
    stream.pipe(res)
  },

  async remove(req, res) {
    const doc = await documentOr404(req.params.id)
    await DocumentModel.remove(doc.id)
    await deleteFile(doc.stored_name)
    const contact = await ContactModel.findById(doc.contact_id)
    await log(req, { action: 'document.delete', entity_type: 'document', entity_id: doc.id, contact_id: doc.contact_id, label: contactLabel(contact), details: doc.original_name })
    res.status(204).end()
  },
}
