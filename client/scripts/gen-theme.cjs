// Génère src/theme-dark.css à partir des couleurs de Tailwind.
// Usage : node scripts/gen-theme.cjs   (à relancer seulement si la palette change)
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const theme = fs.readFileSync(path.join(root, 'node_modules/tailwindcss/theme.css'), 'utf8')
const val = {}
for (const m of theme.matchAll(/--color-([a-z]+)-(\d+):\s*([^;]+);/g)) (val[m[1]] ??= {})[m[2]] = m[3].trim()

// Gris : échelle inversée et ajustée pour la lisibilité sur fond sombre
const SLATE_DARK = { 50: '#030712', 100: '#1a2436', 200: '#273247', 300: '#3b4760', 400: '#6b7a91', 500: '#94a3b8', 600: '#aab6c8', 700: '#c7d1de', 800: '#dfe5ee', 900: '#eef2f7', 950: '#f8fafc' }
const COLORS = ['indigo', 'violet', 'sky', 'emerald', 'amber', 'rose', 'teal', 'orange', 'cyan', 'pink', 'fuchsia']
const BASE = '#111a2e' // fond des cartes en mode sombre

let dark = `  color-scheme: dark;\n  --color-surface: ${BASE};\n`
for (const [k, v] of Object.entries(SLATE_DARK)) dark += `  --color-slate-${k}: ${v};\n`
for (const c of COLORS) {
  const v = val[c]
  // fonds pâles (50–200) -> teintes sombres ; textes foncés (700–950) -> teintes claires ; 300–600 inchangés
  dark += `  --color-${c}-50: color-mix(in oklab, ${v[500]} 13%, ${BASE});\n`
  dark += `  --color-${c}-100: color-mix(in oklab, ${v[500]} 22%, ${BASE});\n`
  dark += `  --color-${c}-200: color-mix(in oklab, ${v[500]} 36%, ${BASE});\n`
  dark += `  --color-${c}-700: ${v[300]};\n  --color-${c}-800: ${v[200]};\n  --color-${c}-900: ${v[100]};\n  --color-${c}-950: ${v[50]};\n`
}
let light = `  color-scheme: light;\n  --color-surface: #fff;\n`
for (const c of ['slate', ...COLORS]) {
  for (const k of ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']) {
    if (c !== 'slate' && !['50', '100', '200', '700', '800', '900', '950'].includes(k)) continue
    light += `  --color-${c}-${k}: ${val[c][k]};\n`
  }
}

const css = `
/* ================================================================
   Mode sombre (généré par scripts/gen-theme.cjs — ne pas modifier à la main)
   Principe : les couleurs de l'interface sont redéfinies d'un bloc quand <html> a la classe .dark
   (gris inversés, teintes pâles assombries) : aucune classe à dupliquer dans les composants.
   .theme-fixed : zones qui gardent leurs couleurs d'origine (barre latérale déjà sombre, aperçu « papier » du devis).
   ================================================================ */
.dark {
${dark}}
.dark .theme-fixed {
${light}}
`
fs.writeFileSync(path.join(root, 'src/theme-dark.css'), css)
console.log('src/theme-dark.css généré')
