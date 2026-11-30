import nodemailer from 'nodemailer'

// L'envoi d'emails est optionnel : il faut renseigner SMTP_* dans le .env
export const isMailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER)

let transporter
function getTransporter() {
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
  return transporter
}

export async function sendMail({ to, subject, text, attachments }) {
  return getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    attachments,
  })
}
