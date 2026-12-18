import { discoverEasDeployments } from "@/config/attestation-services"
import { getActiveChain } from "./blockchain"
import { getVerifiedAttestationsForDIDWithMetadata } from "./attestation-queries"
import type { TrustAnchorsResponse } from "./omatrust-backend"

export async function queryVerificationChains(did: string, chains?: TrustAnchorsResponse["chains"]) {
  const deployments = discoverEasDeployments(chains)
  const active = deployments.find(({ chain }) => chain.id === getActiveChain().id)
  if (!active) throw new Error("EAS is unavailable on the active chain.")

  // Only the active chain contributes to controller authorization and scoring.
  const others = deployments.filter(({ chain }) =>
    chain.id !== active.chain.id && chain.testnet === active.chain.testnet
  )
  const [primary, additional] = await Promise.all([
    (active.schemas
      ? getVerifiedAttestationsForDIDWithMetadata(did, 100, active)
      : getVerifiedAttestationsForDIDWithMetadata(did)).catch(error => {
        throw error instanceof Error ? error : new Error("Failed to fetch attestations.")
      }),
    Promise.all(others.map(async deployment => {
      const { id, name } = deployment.chain
      try {
        const data = await getVerifiedAttestationsForDIDWithMetadata(did, 100, deployment)
        return { id, name, data }
      } catch {
        return { id, name, data: null }
      }
    })),
  ])
  return { primary, additional, active }
}
