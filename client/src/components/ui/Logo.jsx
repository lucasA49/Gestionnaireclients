import { cn } from '../../lib/cn.js'

/** Logo de l'application (même dessin que l'icône installée sur le téléphone) */
export default function Logo({ className }) {
  return <img src="/favicon.svg?v=2" alt="" aria-hidden="true" draggable="false" className={cn('shrink-0 select-none', className)} />
}
