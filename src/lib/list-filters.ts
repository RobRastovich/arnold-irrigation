export interface ListFilter {
  field: string
  operator: string
  value: string
}

export const FILTER_OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Not Equals' },
  { value: 'contains', label: 'Contains' },
  { value: 'not_contains', label: 'Does Not Contain' },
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
          return left.includes(right)
        case 'not_contains':
          return !left.includes(right)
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
  const query = search.trim().toLowerCase()
  if (!query) return true
  return fields.some((field) => String(getValue(item, field) ?? '').toLowerCase().includes(query))
}
