import path from 'node:path'
import { existsSync } from 'node:fs'
import { createBackup, createDocumentsBackup, listBackups, pruneBackups, BACKUP_DIR, BACKUP_FILE } from '../services/backupService.js'
import { HttpError } from '../middlewares/errorHandler.js'


// Réservé aux administrateurs (voir routes). La restauration n'est possible qu'en ligne de commande.
export const backupController = {
  async list(req, res) {
    res.json({ backups: await listBackups(), directory: BACKUP_DIR })
  },

  async create(req, res) {
    const backup = await createBackup('manuel')
    const documents = await createDocumentsBackup({ label: 'manuel' }) // null s'il n'y a aucun document
    await pruneBackups()
    res.status(201).json({ ...backup, documents })
  },

  async download(req, res) {
    const { file } = req.params
    if (!BACKUP_FILE.test(file)) throw new HttpError(400, 'Nom de fichier invalide')
    const full = path.join(BACKUP_DIR, file)
    if (!existsSync(full)) throw new HttpError(404, 'Sauvegarde introuvable')
    res.download(full, file, { dotfiles: 'allow' }) // le dossier des sauvegardes peut être caché (ex. .backups)
  },
}
