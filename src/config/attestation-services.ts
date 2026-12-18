import { ALL_CHAINS } from './chains'

import type { TrustAnchorsResponse } from '@/lib/omatrust-backend'

type Chain = typeof ALL_CHAINS[number]
export type EasDeployment = {
  chain: Chain
  address: string
  schemas?: Record<string, string>
}

// Never accept RPC URLs from remote metadata. An explicit disabled deployment
// overrides the local default, while missing entries retain local support.
export function discoverEasDeployments(anchors: TrustAnchorsResponse['chains'] = {}): EasDeployment[] {
  return ALL_CHAINS.flatMap(chain => {
    const anchor = anchors[`eip155:${chain.id}`] ?? anchors[chain.id]
    const local = 'easContract' in chain.contracts ? chain.contracts.easContract : undefined
    const address = anchor ? anchor.easContract : local
    if (typeof address !== 'string' || !/^0x[0-9a-f]{40}$/i.test(address) || /^0x0{40}$/i.test(address)) return []
    return [{ chain, address, schemas: anchor ? anchor.schemas ?? {} : undefined }]
  })
}

const deployments = discoverEasDeployments()

// Attestation service configuration
export interface AttestationServiceConfig {
  id: string
  name: string
  description: string
  website: string
  docs: string
  supportedChains: number[]
  contracts: Record<number, string> // chainId -> contract address
  features: string[]
  estimatedGasCost?: Record<number, bigint> // chainId -> gas cost in wei
}

// EAS (Ethereum Attestation Service) Configuration for OMAChain
export const EAS_CONFIG: AttestationServiceConfig = {
  id: 'eas',
  name: 'Ethereum Attestation Service',
  description: 'Decentralized attestation service on OMAChain',
  website: 'https://attest.org/',
  docs: 'https://docs.attest.org/',
  supportedChains: deployments.map(({ chain }) => chain.id),
  contracts: Object.fromEntries(deployments.map(({ chain, address }) => [chain.id, address])),
  features: [
    'On-chain attestations',
    'Schema registry',
    'Revocation support',
    'Composable attestations',
    'OMAChain native'
  ],
  estimatedGasCost: Object.fromEntries(deployments.map(({ chain }) => [chain.id, BigInt(100000)]))
}

// All available attestation services
export const ATTESTATION_SERVICES: Record<string, AttestationServiceConfig> = {
  [EAS_CONFIG.id]: EAS_CONFIG,
}

// Helper functions
export function getAttestationService(id: string): AttestationServiceConfig | undefined {
  return ATTESTATION_SERVICES[id]
}

export function getServicesForChain(chainId: number): AttestationServiceConfig[] {
  return Object.values(ATTESTATION_SERVICES).filter(
    service => service.supportedChains.includes(chainId)
  )
}

export function getContractAddress(serviceId: string, chainId: number): string | undefined {
  const service = getAttestationService(serviceId)
  return service?.contracts[chainId]
}

export function getAllServiceIds(): string[] {
  return Object.keys(ATTESTATION_SERVICES)
}

// Query configuration for fetching latest attestations
export const ATTESTATION_QUERY_CONFIG = {
  // Progressive block ranges to try when querying for attestations
  // Tries smaller ranges first for efficiency, expands if needed
  blockRanges: [
    { blocks: 1000, label: '~30 minutes' },
    { blocks: 10000, label: '~5 hours' },
    { blocks: 1000000, label: '~20 days' }
  ],
  // Default number of attestations to display
  defaultLimit: 20,
  // Safety multiplier when fetching events (to account for filtering)
  fetchMultiplier: 2
}
