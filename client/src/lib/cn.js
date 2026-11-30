// Concatène des classes conditionnelles : cn('a', cond && 'b')
export const cn = (...classes) => classes.filter(Boolean).join(' ')
