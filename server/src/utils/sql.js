import { randomUUID } from 'node:crypto'

// Construit dynamiquement INSERT / UPDATE à partir d'un objet { colonne: valeur }.
// Les noms de colonnes viennent TOUJOURS d'une liste blanche (pick), jamais de l'utilisateur ;
// on les vérifie quand même et on les entoure d'accents graves (`colonne`).
const IDENT = /^[a-z_][a-z0-9_]*$/
const ident = (name) => {
  if (!IDENT.test(name)) throw new Error(`Nom de colonne refusé : ${name}`)
  return `\`${name}\``
}

export const newId = () => randomUUID()

/** INSERT : génère l'identifiant si absent. Renvoie { text, values, id }. */
export function buildInsert(table, data) {
  const row = { id: newId(), ...data }
  const cols = Object.keys(row)
  return {
    text: `INSERT INTO ${ident(table)} (${cols.map(ident).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    values: cols.map((c) => row[c]),
    id: row.id,
  }
}

/** UPDATE … WHERE id = ? (met aussi à jour updated_at) */
export function buildUpdate(table, id, data, { touch = true } = {}) {
  const cols = Object.keys(data)
  const sets = cols.map((c) => `${ident(c)} = ?`)
  if (touch) sets.push('updated_at = NOW(3)')
  return {
    text: `UPDATE ${ident(table)} SET ${sets.join(', ')} WHERE id = ?`,
    values: [...cols.map((c) => data[c]), id],
  }
}

/** Échappe les jokers % et _ d'un terme de recherche utilisé dans LIKE */
export const likeTerm = (term) => `%${String(term).replace(/[\\%_]/g, (c) => `\\${c}`)}%`
