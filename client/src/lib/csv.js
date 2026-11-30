// ---------------------------------------------------------------
//  CSV : lecture (import) et écriture (export) compatibles Excel France
//  - séparateur détecté automatiquement à la lecture (; , ou tabulation)
//  - à l'écriture : « ; », guillemets si besoin, BOM UTF-8 (accents corrects dans Excel)
//  - protection contre l'injection de formules (=, +, -, @ en début de cellule)
// ---------------------------------------------------------------

function detectDelimiter(text) {
  const firstLine = text.slice(0, text.search(/\r?\n|$/))
  const counts = [';', ',', '\t'].map((d) => [d, firstLine.split(d).length - 1])
  counts.sort((a, b) => b[1] - a[1])
  return counts[0][1] > 0 ? counts[0][0] : ';'
}

/** Analyse un texte CSV -> tableau de lignes (tableaux de cellules). Gère les guillemets et retours à la ligne. */
export function parseCsv(input) {
  const text = input.replace(/^﻿/, '')
  const delimiter = detectDelimiter(text)
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return { delimiter, rows: rows.filter((r) => r.some((c) => c.trim() !== '')) }
}

const FORMULA = /^[=+\-@\t\r]/
const NUMERIC = /^-?\d+([.,]\d+)?$/

function escapeCell(value) {
  if (value === null || value === undefined) return ''
  let v = String(value)
  if (FORMULA.test(v) && !NUMERIC.test(v)) v = `'${v}` // une cellule ne doit jamais devenir une formule
  return /[";\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export const toCsv = (rows) => '﻿' + rows.map((r) => r.map(escapeCell).join(';')).join('\r\n')

export function downloadCsv(filename, rows) {
  const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Lit un fichier en devinant l'encodage (UTF-8, sinon Windows-1252 des vieux exports Excel) */
export async function readTextFile(file) {
  const buffer = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}
