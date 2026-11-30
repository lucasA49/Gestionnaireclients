import { useNavigate } from 'react-router-dom'
import { cn } from '../lib/cn.js'

/**
 * Tableau générique.
 * columns : [{ key, header, render(row), className, hideBelow: 'md'|'lg'|'xl' }]
 * rowLink : (row) => url (ligne cliquable)
 */
const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell' }

export default function DataTable({ columns, rows, rowLink, empty }) {
  const navigate = useNavigate()
  if (rows.length === 0) return empty
  return (
    <div className="scrollbar-thin overflow-x-auto">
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
  )
}
