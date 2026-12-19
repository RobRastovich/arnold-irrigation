export interface ListFilter {
  field: string
  operator: string
  value: string
}

export const FILTER_OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Not Equals' },
  { value: 'contains', label: 'Contains word' },
  { value: 'not_contains', label: 'Does not contain word' },
  { value: 'greater_than', label: 'Greater Than' },
  { value: 'less_than', label: 'Less Than' },
  { value: 'greater_equal', label: 'Greater or Equal' },
  { value: 'less_equal', label: 'Less or Equal' },
]

function normalizeFilterText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** True when `needle` appears in `haystack` as a whole word or whole phrase, not a partial token. */
export function containsWholeWord(haystack: unknown, needle: unknown): boolean {
  const text = normalizeFilterText(haystack)
  const query = normalizeFilterText(needle)
  if (!query) return true
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(query)}(?:[^a-z0-9]|$)`)
  return pattern.test(text)
}

export function matchesAnyWholeWord(query: unknown, ...values: unknown[]): boolean {
  const q = normalizeFilterText(query)
  if (!q) return true
  return values.some((value) => containsWholeWord(value, q))
}

export function applyFilters<T>(
  items: T[],
  filters: ListFilter[],
  getValue: (item: T, field: string) => unknown
): T[] {
  return items.filter((item) =>
    filters.every((filter) => {
      if (!filter.field || filter.value === '') return true
      const value = getValue(item, filter.field)
      const left = normalizeFilterText(value)
      const right = normalizeFilterText(filter.value)

      switch (filter.operator) {
        case 'equals':
          return left === right
        case 'not_equals':
          return left !== right
        case 'contains':
          return containsWholeWord(left, right)
        case 'not_contains':
          return !containsWholeWord(left, right)
        case 'greater_than':
          return Number(value) > Number(filter.value)
        case 'less_than':
          return Number(value) < Number(filter.value)
        case 'greater_equal':
          return Number(value) >= Number(filter.value)
        case 'less_equal':
          return Number(value) <= Number(filter.value)
        default:
          return true
      }
    })
  )
}

export function matchesSearch<T>(
  item: T,
  search: string,
  getValue: (item: T, field: string) => unknown,
  fields: string[]
): boolean {
  const query = search.trim()
  if (!query) return true
  return fields.some((field) => containsWholeWord(getValue(item, field), query))
}
