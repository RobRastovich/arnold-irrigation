export const CHARGE_TYPES = [
  { value: 'TAXLOT', label: 'Tax Lot' },
  { value: 'ACRE_OF_WATER', label: 'Acre of Water' },
  { value: 'PER_SEASON', label: 'Per Season' },
  { value: 'PER_HEADGATE', label: 'Per Headgate' },
] as const

export type ChargeTypeValue = (typeof CHARGE_TYPES)[number]['value']

export const CHARGE_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  CHARGE_TYPES.map((ct) => [ct.value, ct.label])
)

export const CHARGE_TYPE_VALUES: ChargeTypeValue[] = CHARGE_TYPES.map((ct) => ct.value)

export function isChargeType(value: unknown): value is ChargeTypeValue {
  return typeof value === 'string' && (CHARGE_TYPE_VALUES as string[]).includes(value)
}

/** Unique canal/gate pairs with a gate number. Same headgate on multiple tax lots counts once. */
export function countHeadgates(
  turnouts: Array<{ canal?: string | null; gate?: string | null }>
): number {
  const gates = new Set<string>()
  for (const turnout of turnouts) {
    const gate = (turnout.gate ?? '').trim()
    if (!gate) continue
    const canal = (turnout.canal ?? '').trim().toLowerCase()
    gates.add(`${canal}|${gate.toLowerCase()}`)
  }
  return gates.size
}
