import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Send, Download, Mail, Info } from 'lucide-react'
import Modal from '../../components/ui/Modal.jsx'
import Button from '../../components/ui/Button.jsx'
import { Field, Input, Textarea } from '../../components/ui/Form.jsx'
import { quoteService } from '../../services/index.js'
import { money, date } from '../../lib/format.js'

export default function SendQuoteModal({ open, onClose, quote, settings, onSent }) {
  const [form, setForm] = useState({})
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open || !quote) return
    const from = settings?.company_name || ''
    setForm({
      to: quote.contact_email ?? '',
      subject: `Devis ${quote.number}${quote.title ? ` – ${quote.title}` : ''}${from ? ` | ${from}` : ''}`,
      message:
        `Bonjour ${quote.first_name ?? ''},\n\n` +
        `Suite à nos échanges, veuillez trouver ci-joint notre devis ${quote.number}` +
        `${quote.title ? ` concernant « ${quote.title} »` : ''}, d'un montant de ${money(quote.total_ttc)}` +
        `${settings?.vat_exempt ? '' : ' TTC'}.\n\n` +
        `Ce devis est valable jusqu'au ${date(quote.valid_until)}. Pour l'accepter, il vous suffit de nous le retourner signé avec la mention « Bon pour accord ».\n\n` +
        `Je reste à votre disposition pour toute question.\n\nBien cordialement,\n${settings?.owner_name || from}`,
    })
  }, [open, quote, settings])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function handleSend(e) {
    e.preventDefault()
    setSending(true)
    try {
      await quoteService.send(quote.id, form)
      toast.success(`Devis envoyé à ${form.to}`)
      onSent?.()
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  // Sans SMTP : on télécharge le PDF et on ouvre la messagerie de l'utilisateur
  async function markAsSent() {
    await quoteService.setStatus(quote.id, 'envoye')
    toast.success('Devis marqué comme envoyé')
    onSent?.()
    onClose()
  }
  const mailto = `mailto:${encodeURIComponent(form.to ?? '')}?subject=${encodeURIComponent(form.subject ?? '')}&body=${encodeURIComponent(form.message ?? '')}`
  const mailConfigured = settings?.mail_configured

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Envoyer le devis"
      description={`${quote?.number} · ${money(quote?.total_ttc)}`}
      footer={
        mailConfigured ? (
          <>
            <Button onClick={onClose}>Annuler</Button>
            <Button variant="primary" icon={Send} type="submit" form="send-form" loading={sending}>Envoyer</Button>
          </>
        ) : (
          <>
            <Button onClick={markAsSent}>Marquer comme envoyé</Button>
            <Button variant="primary" icon={Mail} href={mailto}>Ouvrir ma messagerie</Button>
          </>
        )
      }
    >
      {!mailConfigured && (
        <div className="mb-5 flex gap-3 rounded-xl bg-sky-50 p-4 text-sm ring-1 ring-sky-100">
          <Info className="mt-0.5 size-4 shrink-0 text-sky-600" />
          <div className="text-sky-900">
            <p className="font-medium">Envoi direct non configuré</p>
            <p className="mt-1 text-sky-800">
              Téléchargez le PDF puis joignez-le dans votre messagerie (le message ci-dessous est pré-rempli). Pour envoyer
              directement depuis l'application, renseignez les variables <code className="rounded bg-surface px-1">SMTP_*</code> dans <code className="rounded bg-surface px-1">server/.env</code>.
            </p>
            <Button className="mt-3" size="sm" icon={Download} href={quoteService.pdfUrl(quote?.id, true)}>
              Télécharger le PDF
            </Button>
          </div>
        </div>
      )}
      <form id="send-form" onSubmit={handleSend} className="space-y-4">
        <Field label="Destinataire" required>
          <Input type="email" value={form.to ?? ''} onChange={set('to')} required placeholder="client@entreprise.fr" />
        </Field>
        <Field label="Objet">
          <Input value={form.subject ?? ''} onChange={set('subject')} />
        </Field>
        <Field label="Message" hint={mailConfigured ? 'Le devis sera joint automatiquement en PDF.' : undefined}>
          <Textarea rows={10} value={form.message ?? ''} onChange={set('message')} />
        </Field>
      </form>
    </Modal>
  )
}
