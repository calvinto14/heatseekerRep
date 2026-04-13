export type ThetaContract = {
  symbol: string
  expiration: string
  strike: number
  right: string
}

export type ThetaEnvelope<T> = { response: T }

export type ChainEntry = {
  contract: ThetaContract
  openInterest: number
  gamma: number
  vanna: number
  underlyingPrice: number | null
  timestamp: string | null
}

export type DisplayRow = ChainEntry & {
  exposureGex: number
  exposureVex: number
}
