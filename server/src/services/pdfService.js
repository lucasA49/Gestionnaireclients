import PDFDocument from 'pdfkit'

// ---------------------------------------------------------------
//  Génération du PDF d'un devis (A4) — renvoie un Buffer
// ---------------------------------------------------------------

const clean = (s) => (s == null ? '' : String(s).replace(/[  ]/g, ' '))
const money = (n) => clean(new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0))
const num = (n) => clean(new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n || 0))
const date = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR') : '')

const GRAY_900 = '#0f172a'
const GRAY_600 = '#475569'
const GRAY_400 = '#94a3b8'
const GRAY_100 = '#f1f5f9'
const BORDER = '#e2e8f0'

export function buildQuotePdf(quote, settings) {
  return new Promise((resolve, reject) => {
    const accent = settings.accent_color || '#4f46e5'
    const doc = new PDFDocument({ size: 'A4', margins: { top: 50, bottom: 70, left: 50, right: 50 }, bufferPages: true })
    doc.info.Title = `Devis ${quote.number}`
    doc.info.Author = settings.company_name || ''

    const chunks = []
    doc.on('data', (c) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const L = doc.page.margins.left
    const R = doc.page.width - doc.page.margins.right
    const W = R - L

    // ---- Bandeau de couleur ----
    doc.rect(0, 0, doc.page.width, 6).fill(accent)

    // ---- Émetteur (gauche) ----
    let y = 50
    doc.font('Helvetica-Bold').fontSize(16).fillColor(GRAY_900)
      .text(clean(settings.company_name) || 'Votre entreprise', L, y, { width: W / 2 })
    y = doc.y + 4
    doc.font('Helvetica').fontSize(9).fillColor(GRAY_600)
    const emitter = [
      [settings.legal_form, settings.owner_name].filter(Boolean).join(' · '),
      settings.address,
      [settings.postal_code, settings.city].filter(Boolean).join(' '),
      settings.email,
      settings.phone,
      settings.website,
    ].filter(Boolean)
    for (const line of emitter) {
      doc.text(clean(line), L, y, { width: W / 2 })
      y = doc.y + 1
    }
    const emitterBottom = y

    // ---- Titre DEVIS (droite) ----
    doc.font('Helvetica-Bold').fontSize(26).fillColor(accent).text('DEVIS', L, 48, { width: W, align: 'right' })
    doc.font('Helvetica').fontSize(10).fillColor(GRAY_900).text(`N° ${clean(quote.number)}`, L, 82, { width: W, align: 'right' })
    doc.fontSize(9).fillColor(GRAY_600)
      .text(`Date d'émission : ${date(quote.issue_date)}`, L, 98, { width: W, align: 'right' })
    if (quote.valid_until) doc.text(`Valable jusqu'au : ${date(quote.valid_until)}`, L, 111, { width: W, align: 'right' })

    // ---- Destinataire ----
    y = Math.max(emitterBottom, 135) + 15
    const boxX = L + W / 2 + 10
    const boxW = W / 2 - 10
    const recipient = [
      quote.company,
      `${quote.first_name ?? ''} ${quote.last_name ?? ''}`.trim(),
      quote.address,
      [quote.postal_code, quote.city].filter(Boolean).join(' '),
      quote.contact_email,
      quote.siret ? `SIRET : ${quote.siret}` : null,
    ].filter(Boolean)
    const boxH = 30 + recipient.length * 13
    doc.roundedRect(boxX, y, boxW, boxH, 6).fill(GRAY_100)
    doc.font('Helvetica-Bold').fontSize(8).fillColor(GRAY_400).text('DESTINATAIRE', boxX + 14, y + 12)
    let ry = y + 26
    recipient.forEach((line, i) => {
      doc.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(i === 0 ? 10 : 9).fillColor(i === 0 ? GRAY_900 : GRAY_600)
        .text(clean(line), boxX + 14, ry, { width: boxW - 28 })
      ry = doc.y + 2
    })
    y = y + boxH + 25

    // ---- Objet ----
    if (quote.title) {
      doc.font('Helvetica-Bold').fontSize(11).fillColor(GRAY_900).text(`Objet : ${clean(quote.title)}`, L, y, { width: W })
      y = doc.y + 15
    }

    // ---- Tableau des lignes ----
    const vatExempt = settings.vat_exempt
    const cols = vatExempt
      ? [
          { key: 'description', label: 'Désignation', w: W - 250, align: 'left' },
          { key: 'quantity', label: 'Qté', w: 50, align: 'right' },
          { key: 'unit', label: 'Unité', w: 50, align: 'left' },
          { key: 'unit_price', label: 'PU HT', w: 70, align: 'right' },
          { key: 'total', label: 'Total HT', w: 80, align: 'right' },
        ]
      : [
          { key: 'description', label: 'Désignation', w: W - 295, align: 'left' },
          { key: 'quantity', label: 'Qté', w: 45, align: 'right' },
          { key: 'unit', label: 'Unité', w: 50, align: 'left' },
          { key: 'unit_price', label: 'PU HT', w: 75, align: 'right' },
          { key: 'vat_rate', label: 'TVA', w: 45, align: 'right' },
          { key: 'total', label: 'Total HT', w: 80, align: 'right' },
        ]
    const PAD = 8

    const drawHeader = () => {
      doc.rect(L, y, W, 24).fill(accent)
      let x = L
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#ffffff')
      for (const c of cols) {
        doc.text(c.label.toUpperCase(), x + PAD, y + 8, { width: c.w - PAD * 2, align: c.align })
        x += c.w
      }
      y += 24
    }
    drawHeader()

    const pageBottom = () => doc.page.height - doc.page.margins.bottom
    quote.items.forEach((it, idx) => {
      const values = {
        description: clean(it.description),
        quantity: num(it.quantity),
        unit: clean(it.unit),
        unit_price: money(it.unit_price),
        vat_rate: `${num(it.vat_rate)} %`,
        total: money(it.quantity * it.unit_price),
      }
      doc.font('Helvetica').fontSize(9)
      const h = Math.max(doc.heightOfString(values.description, { width: cols[0].w - PAD * 2 }), 11) + PAD * 2
      if (y + h > pageBottom()) {
        doc.addPage()
        y = doc.page.margins.top
        drawHeader()
      }
      if (idx % 2 === 1) doc.rect(L, y, W, h).fill('#f8fafc')
      let x = L
      for (const c of cols) {
        doc.font('Helvetica').fontSize(9).fillColor(c.key === 'description' ? GRAY_900 : GRAY_600)
          .text(values[c.key], x + PAD, y + PAD, { width: c.w - PAD * 2, align: c.align })
        x += c.w
      }
      y += h
      doc.moveTo(L, y).lineTo(R, y).lineWidth(0.5).strokeColor(BORDER).stroke()
    })

    // ---- Totaux ----
    const subtotal = quote.items.reduce((s, it) => s + it.quantity * it.unit_price, 0)
    const rows = [['Sous-total HT', money(subtotal)]]
    if (Number(quote.discount_rate) > 0) {
      rows.push([`Remise (${num(quote.discount_rate)} %)`, `- ${money(subtotal - quote.total_ht)}`])
      rows.push(['Total HT', money(quote.total_ht)])
    }
    if (!vatExempt) {
      // TVA détaillée par taux (base HT après remise)
      const factor = 1 - (Number(quote.discount_rate) || 0) / 100
      const byRate = new Map()
      for (const it of quote.items) {
        const rate = Number(it.vat_rate) || 0
        byRate.set(rate, (byRate.get(rate) ?? 0) + it.quantity * it.unit_price * factor)
      }
      const rates = [...byRate.entries()].filter(([, base]) => base !== 0).sort((a, b) => b[0] - a[0])
      for (const [rate, base] of rates) {
        const label = rates.length > 1 ? `TVA ${num(rate)} % sur ${money(base)}` : `TVA ${num(rate)} %`
        rows.push([label, money(Math.round(base * rate) / 100)])
      }
      if (rates.length === 0) rows.push(['TVA', money(0)])
    }

    const totalsH = rows.length * 18 + 34
    if (y + 20 + totalsH > pageBottom()) {
      doc.addPage()
      y = doc.page.margins.top
    }
    y += 16
    const tx = R - 220
    for (const [label, value] of rows) {
      doc.font('Helvetica').fontSize(9.5).fillColor(GRAY_600).text(label, tx - 40, y, { width: 160 })
      doc.fillColor(GRAY_900).text(value, tx + 110, y, { width: 110, align: 'right' })
      y += 18
    }
    doc.roundedRect(tx - 10, y + 2, 230, 30, 5).fill(accent)
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#ffffff')
      .text(vatExempt ? 'Total net' : 'Total TTC', tx, y + 12, { width: 120 })
      .text(money(quote.total_ttc), tx + 100, y + 12, { width: 110, align: 'right' })
    y += 46
    if (vatExempt) {
      doc.font('Helvetica-Oblique').fontSize(8).fillColor(GRAY_600)
        .text('TVA non applicable, art. 293 B du CGI', tx - 10, y, { width: 230, align: 'right' })
      y = doc.y + 6
    }

    // ---- Notes & conditions ----
    const block = (title, text) => {
      if (!text) return
      doc.font('Helvetica').fontSize(9)
      const h = doc.heightOfString(clean(text), { width: W }) + 20
      if (y + h > pageBottom()) {
        doc.addPage()
        y = doc.page.margins.top
      }
      doc.font('Helvetica-Bold').fontSize(9).fillColor(GRAY_900).text(title, L, y)
      doc.font('Helvetica').fontSize(9).fillColor(GRAY_600).text(clean(text), L, doc.y + 3, { width: W })
      y = doc.y + 14
    }
    y += 6
    block('Notes', quote.notes)
    block('Conditions', quote.terms)
    if (settings.iban) {
      block('Coordonnées bancaires', `IBAN : ${settings.iban}${settings.bic ? `   ·   BIC : ${settings.bic}` : ''}`)
    }

    // ---- Bon pour accord ----
    if (y + 95 > pageBottom()) {
      doc.addPage()
      y = doc.page.margins.top
    }
    const sx = R - 240
    doc.roundedRect(sx, y + 4, 240, 85, 6).lineWidth(0.8).strokeColor(BORDER).stroke()
    doc.font('Helvetica-Bold').fontSize(9).fillColor(GRAY_900).text('Bon pour accord', sx + 12, y + 14)
    doc.font('Helvetica').fontSize(8).fillColor(GRAY_400)
      .text('Date, signature et cachet, précédés de la mention « Bon pour accord »', sx + 12, y + 28, { width: 216 })

    // ---- Pied de page (toutes les pages) ----
    const legal = [
      settings.company_name,
      settings.legal_form,
      settings.siret ? `SIRET ${settings.siret}` : null,
      settings.vat_number && !settings.vat_exempt ? `TVA ${settings.vat_number}` : null,
    ].filter(Boolean).map(clean).join('  ·  ')
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      doc.page.margins.bottom = 0
      const fy = doc.page.height - 45
      doc.moveTo(L, fy - 8).lineTo(R, fy - 8).lineWidth(0.5).strokeColor(BORDER).stroke()
      doc.font('Helvetica').fontSize(7.5).fillColor(GRAY_400)
        .text(legal, L, fy, { width: W - 60, lineBreak: false })
        .text(`Page ${i + 1} / ${range.count}`, R - 60, fy, { width: 60, align: 'right', lineBreak: false })
    }

    doc.end()
  })
}
