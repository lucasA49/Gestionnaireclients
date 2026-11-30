// Construit dynamiquement INSERT / UPDATE à partir d'un objet { colonne: valeur }.
// Les noms de colonnes viennent toujours d'une liste blanche (pick), jamais de l'utilisateur.
export function buildInsert(table, data) {
  const cols = Object.keys(data)
  const params = cols.map((_, i) => `$${i + 1}`)
  return {
    text: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${params.join(', ')}) RETURNING *`,
    values: cols.map((c) => data[c]),
  }
}

export function buildUpdate(table, id, data, idColumn = 'id') {
  const cols = Object.keys(data)
  const sets = cols.map((c, i) => `${c} = $${i + 1}`)
  return {
    text: `UPDATE ${table} SET ${sets.join(', ')}, updated_at = NOW() WHERE ${idColumn} = $${cols.length + 1} RETURNING *`,
    values: [...cols.map((c) => data[c]), id],
  }
}
