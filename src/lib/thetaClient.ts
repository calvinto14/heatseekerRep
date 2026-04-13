import type { ThetaContract, ThetaEnvelope } from './thetaTypes'

const V3 = '/v3'

async function thetaFetch(path: string, params: Record<string, string>): Promise<string> {
  const q = new URLSearchParams({ ...params, format: 'json' })
  const res = await fetch(`${V3}${path}?${q}`)
  const text = await res.text()
  if (!res.ok) {
    throw new Error(text.trim() || `${res.status} ${res.statusText}`)
  }
  return text
}

export async function listExpirations(symbol: string): Promise<string[]> {
  const text = await thetaFetch('/option/list/expirations', { symbol })
  const data = JSON.parse(text) as ThetaEnvelope<{ symbol: string; expiration: string }[]>
  return [...new Set((data.response ?? []).map((r) => r.expiration))].sort()
}

type SnapshotBlock = { contract: ThetaContract; data: Record<string, unknown>[] }

function flattenSnapshot(text: string): { contract: ThetaContract; row: Record<string, unknown> }[] {
  const data = JSON.parse(text) as ThetaEnvelope<SnapshotBlock[]>
  const out: { contract: ThetaContract; row: Record<string, unknown> }[] = []
  for (const item of data.response ?? []) {
    const row = item.data?.[0]
    if (row && item.contract) out.push({ contract: item.contract, row })
  }
  return out
}

export async function snapshotOpenInterest(
  symbol: string,
  expiration: string,
  strikeRange: string,
): Promise<Map<string, number>> {
  const text = await thetaFetch('/option/snapshot/open_interest', {
    symbol,
    expiration,
    strike_range: strikeRange,
    right: 'both',
    strike: '*',
  })
  const flat = flattenSnapshot(text)
  const map = new Map<string, number>()
  for (const { contract, row } of flat) {
    const oi = row.open_interest
    if (typeof oi === 'number') map.set(contractKey(contract), oi)
  }
  return map
}

export async function snapshotSecondOrderGreeks(
  symbol: string,
  expiration: string,
  strikeRange: string,
): Promise<
  Map<
    string,
    { gamma: number; vanna: number; underlyingPrice: number | null; timestamp: string | null }
  >
> {
  const text = await thetaFetch('/option/snapshot/greeks/second_order', {
    symbol,
    expiration,
    strike_range: strikeRange,
    right: 'both',
    strike: '*',
  })
  const flat = flattenSnapshot(text)
  const map = new Map<
    string,
    { gamma: number; vanna: number; underlyingPrice: number | null; timestamp: string | null }
  >()
  for (const { contract, row } of flat) {
    const gamma = row.gamma
    const vanna = row.vanna
    if (typeof gamma !== 'number' || typeof vanna !== 'number') continue
    const up = row.underlying_price
    const ts = row.timestamp
    map.set(contractKey(contract), {
      gamma,
      vanna,
      underlyingPrice: typeof up === 'number' ? up : null,
      timestamp: typeof ts === 'string' ? ts : null,
    })
  }
  return map
}

export function contractKey(c: ThetaContract): string {
  return `${c.expiration}|${c.strike}|${String(c.right).toUpperCase()}`
}
