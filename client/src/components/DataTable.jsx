import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '../lib/cn.js'

/**
 * Tableau générique.
 * columns : [{ key, header, render(row), className, hideBelow: 'md'|'lg'|'xl' }]
 * rowLink : (row) => url (ligne cliquable)
 * mobileCard : (row) => contenu d'une carte ; sous 768 px, les lignes s'affichent en cartes
 *              (un tableau réduit à 2 colonnes n'est pas exploitable sur téléphone)
 */
const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' }

export default function DataTable({ columns, rows, rowLink, mobileCard, empty }) {
  const navigate = useNavigate()
  if (rows.length === 0) return empty
  return (
    <>
      {mobileCard && (
        <ul className="divide-y divide-slate-100 md:hidden">
          {rows.map((row) => (
            <li key={row.id}>
              {rowLink ? (
                <Link to={rowLink(row)} className="flex items-center gap-3 px-4 py-3.5 transition active:bg-slate-50">
                  <div className="min-w-0 flex-1">{mobileCard(row)}</div>
                  <ChevronRight className="size-4 shrink-0 text-slate-300" />
                </Link>
              ) : (
                <div className="px-4 py-3.5">{mobileCard(row)}</div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className={cn('scrollbar-thin overflow-x-auto', mobileCard && 'hidden md:block')}>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              {columns.map((c) => (
                <th key={c.key} className={cn('px-4 py-2.5 text-xs font-medium whitespace-nowrap text-slate-500', HIDE[c.hideBelow], c.headerClassName)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={rowLink ? () => navigate(rowLink(row)) : undefined}
                className={cn('transition', rowLink && 'cursor-pointer hover:bg-slate-50/80')}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3 align-middle', HIDE[c.hideBelow], c.className)}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
