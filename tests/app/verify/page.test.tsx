import React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockGetVerifiedAttestations = vi.fn()
const mockGetControllerConfirmation = vi.fn()
const mockGetPublicTrustAnchors = vi.fn()
const mockGetControllerAuthorization = vi.fn()
const mockProvider = {}
const mockEasAddress = `0x${'e'.repeat(40)}`

vi.mock('@oma3/omatrust/reputation', () => ({
  getControllerAuthorization: (...args: unknown[]) => mockGetControllerAuthorization(...args),
}))
let mockTrustAnchors = { version: 1, updatedAt: '', widgetOrigins: [], chains: {}, registries: [] as unknown[] }

vi.mock('@oma3/omatrust/identity', async () => {
  const actual = await vi.importActual<typeof import('@oma3/omatrust/identity')>(
    '@oma3/omatrust/identity'
  )
  return {
    ...actual,
    artifactDidFromJson: vi.fn(async () => 'did:artifact:bafkreifromjson'),
    artifactDidFromBytes: vi.fn(async () => 'did:artifact:bafkreifrombytes'),
  }
})

vi.mock('@/lib/blockchain', () => ({
  getActiveChain: () => ({
    id: 66238,
    rpc: 'https://rpc.testnet.chain.oma3.org/',
    name: 'OMAChain Testnet',
    nativeCurrency: { name: 'OMA', symbol: 'OMA', decimals: 18 },
    blockExplorers: [],
  }),
}))

vi.mock('@/lib/attestation-queries', () => ({
  getVerifiedAttestationsForDIDWithMetadata: (...args: unknown[]) => mockGetVerifiedAttestations(...args),
  sortByCategoryPriority: (attestations: unknown[]) => attestations,
  getProviderAndEas: () => ({ provider: mockProvider, easContractAddress: mockEasAddress }),
}))

vi.mock('@/lib/omatrust-backend', () => ({
  getControllerConfirmation: (...args: unknown[]) => mockGetControllerConfirmation(...args),
  getPublicTrustAnchors: (...args: unknown[]) => mockGetPublicTrustAnchors(...args),
}))

vi.mock('@/components/latest-attestations', () => ({
  LatestAttestations: ({ data, emptyMessage }: { data: unknown[]; emptyMessage: string }) => (
    <div data-testid="latest-attestations">
      {data.length > 0 ? `${data.length} attestations` : emptyMessage}
    </div>
  ),
}))

import VerifyPage from '@/app/verify/page'

const attestation = {
  uid: `0x${'1'.repeat(64)}`,
  schema: `0x${'2'.repeat(64)}`,
  attester: `0x${'a'.repeat(40)}`,
  recipient: `0x${'b'.repeat(40)}`,
  data: '0x',
  time: 1,
  expirationTime: 0,
  revocationTime: 0,
  refUID: `0x${'0'.repeat(64)}`,
  revocable: true,
  schemaId: 'certification',
  schemaTitle: 'Certification',
  verification: {
    valid: true,
    checks: { schema: true },
    reasons: [],
  },
}

const responsibilityClaimAttestation = {
  ...attestation,
  uid: `0x${'3'.repeat(64)}`,
  attester: '0x123',
  schemaId: 'responsibility-claim',
  schemaTitle: 'Responsibility Claim',
  decodedData: {
    responsibleParty: 'did:web:example.com',
    subject: 'did:artifact:bafkreiabc',
    subjectLabel: 'example artifact',
    responsibilityType: ['creator'],
    issuedAt: 100,
    effectiveAt: 0,
    expiresAt: 0,
  },
}

const securityAssessmentAttestation = {
  ...attestation,
  uid: `0x${'4'.repeat(64)}`,
  schemaId: 'security-assessment',
  schemaTitle: 'Security Assessment',
  decodedData: { subject: 'did:artifact:bafkreiabc', effectiveAt: 0, expiresAt: 0 },
  verification: undefined,
}

const certificationAttestation = {
  ...attestation,
  uid: `0x${'5'.repeat(64)}`,
  decodedData: { subject: 'did:artifact:bafkreiabc', effectiveAt: 0, expiresAt: 0 },
  verification: undefined,
}

function searchAndVerify(value: string) {
  fireEvent.change(screen.getByLabelText('Search DID'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: /verify/i }))
}

describe('Verify page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/verify')
    mockTrustAnchors = { version: 1, updatedAt: '', widgetOrigins: [], chains: {}, registries: [] }
    mockGetPublicTrustAnchors.mockResolvedValue(mockTrustAnchors)
    mockGetVerifiedAttestations.mockResolvedValue([attestation])
    mockGetControllerAuthorization.mockResolvedValue({ authorized: true, anchoredFrom: BigInt(100), until: null })
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:example.com', label: 'example.com' },
      domain: 'example.com',
      controllerKeys: [
        {
          id: `did:pkh:eip155:66238:0x${'1'.repeat(40)}`,
          canonicalId: 'did:pkh:eip155:66238:0x123',
          label: '0x123',
          sources: ['dns-txt'],
          basic: true,
        },
      ],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })
  })

  it('keeps testnet results when a second testnet fails and excludes mainnet', async () => {
    const entry = { name: 'test', easContract: '0x' + '1'.repeat(40), schemas: {} }
    mockTrustAnchors.chains = { 'eip155:66238': entry, 'eip155:84532': entry, 'eip155:1': entry }
    mockGetVerifiedAttestations.mockResolvedValueOnce([attestation]).mockRejectedValueOnce(new Error('offline'))
    render(<VerifyPage />)
    searchAndVerify('did:web:example.com')
    expect(await screen.findByText('Attestations on Base Sepolia')).toBeInTheDocument()
    expect(screen.getByText(/Could not load attestations/)).toBeInTheDocument()
    expect(mockGetVerifiedAttestations).toHaveBeenCalledTimes(2)
  })

  it('shows a Google-style search before results', () => {
    render(<VerifyPage />)
    expect(screen.getByText('OMATrust')).toBeInTheDocument()
    expect(screen.getByLabelText('Search DID')).toBeInTheDocument()
    expect(screen.getByLabelText('Upload file')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /verify/i })).toBeDisabled()
    expect(screen.queryByText(/to verify its artifact DID/i)).not.toBeInTheDocument()
  })

  it('loads and verifies the DID from the URL', async () => {
    window.history.replaceState({}, '', '/verify?did=did%3Aweb%3Aexample.com')

    render(<VerifyPage />)

    await waitFor(() => {
      expect(mockGetVerifiedAttestations).toHaveBeenCalledWith('did:web:example.com')
    })
    expect(screen.getByLabelText('Search DID')).toHaveValue('did:web:example.com')
    expect(screen.getByText('1 attestations')).toBeInTheDocument()
  })

  it('updates the URL after verification and copies the report URL', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    render(<VerifyPage />)
    searchAndVerify('did:web:example.com')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Share this report' })).toBeInTheDocument()
    })
    expect(new URL(window.location.href).searchParams.get('did')).toBe('did:web:example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Share this report' }))

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledOnce()
    })
    expect(new URL(writeText.mock.calls[0][0]).searchParams.get('did')).toBe('did:web:example.com')
    expect(screen.getByText('The report URL has been copied to the clipboard.')).toBeInTheDocument()
  })

  it('detects DID type while typing', () => {
    render(<VerifyPage />)
    fireEvent.change(screen.getByLabelText('Search DID'), {
      target: { value: 'did:pkh:eip155:66238:0x1234567890123456789012345678901234567890' },
    })
    expect(screen.getByText(/Detected: Blockchain Address/)).toBeInTheDocument()
  })

  it('resolves a bare address to did:pkh and verifies', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([])
    render(<VerifyPage />)
    searchAndVerify('0x1234567890123456789012345678901234567890')

    await waitFor(() => {
      expect(mockGetVerifiedAttestations).toHaveBeenCalledWith(
        'did:pkh:eip155:66238:0x1234567890123456789012345678901234567890'
      )
    })
    expect(screen.getByText('Blockchain Address')).toBeInTheDocument()
    expect(screen.getByText('Who authorized this')).toBeInTheDocument()
    expect(screen.getByLabelText('Check key authorizations')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^check$/i })).toBeInTheDocument()
    expect(mockGetControllerConfirmation).not.toHaveBeenCalled()
    expect(screen.getByText('did:pkh:eip155:66238:0x1234567890123456789012345678901234567890')).toBeInTheDocument()
  })

  it('shows the DID summary without a trust meter', async () => {
    render(<VerifyPage />)
    searchAndVerify('did:web:example.com')

    await waitFor(() => {
      expect(mockGetVerifiedAttestations).toHaveBeenCalledWith('did:web:example.com')
    })

    const summary = screen.getByRole('region', { name: 'DID summary' })
    expect(within(summary).getByText('Web Domain / URL')).toBeInTheDocument()
    expect(within(summary).getByText('1 attestation')).toBeInTheDocument()
    expect(within(summary).getByText('did:web:example.com')).toBeInTheDocument()
    expect(within(summary).queryByText('Emerging')).not.toBeInTheDocument()
    expect(within(summary).queryByText('/ 100')).not.toBeInTheDocument()
  })

  it('shows Authorized keys copy for a domain, not Who authorized this', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([])
    mockGetControllerConfirmation.mockResolvedValueOnce({
      subject: { did: 'did:web:oma3.org', label: 'oma3.org' },
      domain: 'oma3.org',
      controllerKeys: [
        {
          id: 'did:pkh:eip155:66238:0x96fa5ab5e519641bd8a840a6b26d17db7497618b',
          canonicalId: 'did:pkh:eip155:66238:0x96fa5ab5e519641bd8a840a6b26d17db7497618b',
          label: '0x96fa',
          sources: ['dns-txt'],
          basic: true,
        },
      ],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify('did:web:oma3.org')

    await waitFor(() => {
      expect(screen.getByText('Authorized keys')).toBeInTheDocument()
    })
    expect(screen.queryByText('Who authorized this')).not.toBeInTheDocument()
    expect(
      screen.getByText('did:pkh:eip155:66238:0x96fa5ab5e519641bd8a840a6b26d17db7497618b')
    ).toBeInTheDocument()
    expect(screen.queryByText('0x96fa', { exact: true })).not.toBeInTheDocument()
  })

  it('deduplicates the same wallet across chains and combines its authorization signals', async () => {
    const wallet = `0x${'d'.repeat(40)}`
    const dnsKey = `did:pkh:eip155:6623:${wallet}`
    const witnessKey = `did:pkh:eip155:66238:${wallet}`
    mockGetVerifiedAttestations.mockResolvedValueOnce([
      {
        ...attestation,
        uid: `0x${'6'.repeat(64)}`,
        schemaId: 'controller-witness',
        decodedData: { subject: 'did:web:oma3.org', controller: witnessKey },
      },
      {
        ...attestation,
        uid: `0x${'7'.repeat(64)}`,
        schemaId: 'key-binding',
        decodedData: { subject: 'did:web:oma3.org', keyId: witnessKey },
      },
    ])
    mockGetControllerConfirmation.mockResolvedValueOnce({
      subject: { did: 'did:web:oma3.org', label: 'oma3.org' },
      domain: 'oma3.org',
      controllerKeys: [
        {
          id: dnsKey,
          canonicalId: dnsKey,
          label: wallet,
          sources: ['dns-txt'],
          basic: true,
        },
      ],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify('did:web:oma3.org')

    const authorizedSection = await waitFor(() =>
      screen.getByText('Authorized keys').closest('section')
    )
    expect(authorizedSection).not.toBeNull()
    expect(within(authorizedSection!).getByText(dnsKey)).toBeInTheDocument()
    expect(within(authorizedSection!).queryByText(witnessKey)).not.toBeInTheDocument()
    expect(
      within(authorizedSection!).getByText('DNS TXT, Controller witness, Key binding')
    ).toBeInTheDocument()
    expect(within(authorizedSection!).getAllByRole('listitem')).toHaveLength(1)
    expect(within(authorizedSection!).getByText('Basic')).toBeInTheDocument()
    expect(within(authorizedSection!).getByText('Intermediate')).toBeInTheDocument()
    expect(within(authorizedSection!).getByText('Advanced')).toBeInTheDocument()
  })

  it('checks whether a domain authorized a previously verified key', async () => {
    const keyDid = 'did:pkh:eip155:66238:0x96fa5ab5e519641bd8a840a6b26d17db7497618b'
    mockGetVerifiedAttestations.mockResolvedValue([])
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:oma3.org', label: 'oma3.org' },
      domain: 'oma3.org',
      controllerKeys: [
        {
          id: keyDid,
          canonicalId: keyDid,
          label: '0x96fa',
          sources: ['dns-txt', 'did-json'],
          basic: true,
        },
      ],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify(keyDid)

    await waitFor(() => {
      expect(screen.getByLabelText('Check key authorizations')).toBeInTheDocument()
    })
    expect(mockGetControllerConfirmation).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Check key authorizations'), {
      target: { value: 'oma3.org' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^check$/i }))

    await waitFor(() => {
      expect(screen.getByText('Authorized')).toBeInTheDocument()
    })
    expect(mockGetControllerConfirmation).toHaveBeenCalledWith({ subjectDid: 'did:web:oma3.org' })
    expect(screen.getByText(/Verification Methods: DNS TXT, DID document/)).toBeInTheDocument()
    expect(screen.getAllByText(keyDid).length).toBeGreaterThan(0)
    expect(screen.getByText('did:web:oma3.org')).toBeInTheDocument()
    expect(screen.getByText(/Basic:/)).toHaveTextContent('Basic: Yes')
  })

  it('shows Not authorized when the domain did not authorize the key', async () => {
    mockGetVerifiedAttestations.mockResolvedValue([])
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:example.com', label: 'example.com' },
      domain: 'example.com',
      controllerKeys: [],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify('did:pkh:eip155:66238:0x437c80895a46d2162301d145428f5f3a849eb212')

    await waitFor(() => {
      expect(screen.getByLabelText('Check key authorizations')).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText('Check key authorizations'), {
      target: { value: 'example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^check$/i }))

    await waitFor(() => {
      expect(screen.getByText('Not authorized')).toBeInTheDocument()
    })
    expect(screen.getByText(/Basic:/)).toHaveTextContent('Basic: No')
  })

  it('does not count revoked attestations when checking key authorization', async () => {
    const keyDid = `did:pkh:eip155:66238:0x${'4'.repeat(40)}`
    mockGetVerifiedAttestations
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ...attestation,
          uid: `0x${'8'.repeat(64)}`,
          schemaId: 'controller-witness',
          revocationTime: 1700000000,
          decodedData: { subject: 'did:web:example.com', controller: keyDid },
        },
        {
          ...attestation,
          uid: `0x${'9'.repeat(64)}`,
          schemaId: 'key-binding',
          revocationTime: 1700000000,
          decodedData: { subject: 'did:web:example.com', keyId: keyDid },
        },
      ])
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:example.com', label: 'example.com' },
      domain: 'example.com',
      controllerKeys: [],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify(keyDid)

    await waitFor(() => {
      expect(screen.getByLabelText('Check key authorizations')).toBeInTheDocument()
    })
    fireEvent.change(screen.getByLabelText('Check key authorizations'), {
      target: { value: 'example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^check$/i }))

    await waitFor(() => {
      expect(screen.getByText('Not authorized')).toBeInTheDocument()
    })
    expect(screen.getByText(/Intermediate:/)).toHaveTextContent('Intermediate: No')
    expect(screen.getByText(/Advanced:/)).toHaveTextContent('Advanced: No')
  })

  it('shows websites that claim an artifact', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([responsibilityClaimAttestation])
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:example.com', label: 'example.com' },
      domain: 'example.com',
      controllerKeys: [
        {
          id: `did:pkh:eip155:66238:0x${'1'.repeat(40)}`,
          canonicalId: 'did:pkh:eip155:66238:0x123',
          label: '0x123',
          sources: ['dns-txt'],
          basic: true,
        },
      ],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('Websites that claim this')).toBeInTheDocument()
    })
    expect(screen.getByText('example.com')).toBeInTheDocument()
    expect(screen.getByText('did:web:example.com')).toBeInTheDocument()
    expect(screen.getByText('Verified')).toBeInTheDocument()
    expect(screen.getByText('creator')).toBeInTheDocument()
  })

  it('shows empty website-claim copy when no websites claim the artifact', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([certificationAttestation])

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('No websites claim this artifact yet.')).toBeInTheDocument()
    })
  })

  it('shows an error when subject verification fails', async () => {
    mockGetVerifiedAttestations.mockRejectedValueOnce(new Error('Query failed'))
    render(<VerifyPage />)
    searchAndVerify('did:web:example.com')

    await waitFor(() => {
      expect(screen.getByText('Query failed')).toBeInTheDocument()
    })
  })

  it('prompts when search is empty and submitted', async () => {
    render(<VerifyPage />)
    const form = screen.getByRole('button', { name: /verify/i }).closest('form')
    fireEvent.submit(form!)

    await waitFor(() => {
      expect(screen.getByText('Enter a DID, address, domain, or upload a file.')).toBeInTheDocument()
    })
    expect(mockGetVerifiedAttestations).not.toHaveBeenCalled()
  })

  it('still renders results when trust anchors fail to load', async () => {
    mockGetPublicTrustAnchors.mockRejectedValueOnce(new Error('anchors down'))
    render(<VerifyPage />)
    searchAndVerify('did:web:example.com')

    await waitFor(() => {
      expect(screen.getByText('1 attestations')).toBeInTheDocument()
    })
  })

  it('shows failed verification reasons on website claims', async () => {
    mockGetControllerAuthorization.mockResolvedValueOnce({ authorized: false, anchoredFrom: null, until: null })
    mockGetVerifiedAttestations.mockResolvedValueOnce([responsibilityClaimAttestation])
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:example.com', label: 'example.com' },
      domain: 'example.com',
      controllerKeys: [],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('Needs review')).toBeInTheDocument()
    })
    expect(
      screen.getByText('Attester is not an authorized controller for the responsible party.')
    ).toBeInTheDocument()
  })

  it.each([
    ['before the start', 99, BigInt(100), BigInt(200), false],
    ['at the start', 100, BigInt(100), BigInt(200), true],
    ['one second before the end', 199, BigInt(100), BigInt(200), true],
    ['at the inclusive end', 200, BigInt(100), BigInt(200), true],
    ['after the end', 201, BigInt(100), BigInt(200), false],
    ['at an open-ended start', 100, BigInt(100), null, true],
    ['after an open-ended start', 1000, BigInt(100), null, true],
    ['before an open-ended start', 99, BigInt(100), null, false],
    ['with bigint timestamps at the end', BigInt('9007199254740993'), BigInt('9007199254740992'), BigInt('9007199254740993'), true],
    ['with bigint timestamps after the end', BigInt('9007199254740994'), BigInt('9007199254740992'), BigInt('9007199254740993'), false],
    ['with no start bound', 0, null, null, true],
    ['with no start bound at the end', 200, null, BigInt(200), true],
    ['with no start bound after the end', 201, null, BigInt(200), false],
    ['with decimal string timestamps', '100', BigInt(100), null, true],
  ])('checks claim issuance %s', async (_label, issuedAt, anchoredFrom, until, passes) => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([{
      ...responsibilityClaimAttestation,
      decodedData: { ...responsibilityClaimAttestation.decodedData, issuedAt },
    }])
    mockGetControllerAuthorization.mockResolvedValueOnce({ authorized: true, anchoredFrom, until })

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText(passes ? 'Verified' : 'Needs review')).toBeInTheDocument()
    })
    expect(screen.getByText('Issued during authorization window')).toBeInTheDocument()
    if (!passes) {
      expect(screen.getByText("Claim was issued outside the controller's authorization window.")).toBeInTheDocument()
      expect(screen.queryByText('Verified')).not.toBeInTheDocument()
    }
    expect(mockGetControllerAuthorization).toHaveBeenCalledWith({
      subjectDid: 'did:web:example.com',
      controllerDid: 'did:pkh:eip155:66238:0x123',
      chain: 'eip155:66238',
      provider: mockProvider,
      easContractAddress: mockEasAddress,
    })
  })

  it.each([undefined, null, '', 'invalid', -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    'does not verify claims with invalid issuedAt %s', async (issuedAt) => {
      mockGetVerifiedAttestations.mockResolvedValueOnce([{
        ...responsibilityClaimAttestation,
        decodedData: { ...responsibilityClaimAttestation.decodedData, issuedAt },
      }])
      render(<VerifyPage />)
      searchAndVerify('did:artifact:bafkreiabc')
      await waitFor(() => expect(screen.getByText('Needs review')).toBeInTheDocument())
      expect(screen.getByText('Responsibility claim issuedAt is missing or invalid.')).toBeInTheDocument()
      expect(screen.queryByText('Responsibility claim is missing required fields.')).not.toBeInTheDocument()
    }
  )

  it.each(['responsibleParty', 'subject', 'responsibilityType'].flatMap((field) =>
    [undefined, 'invalid'].map((issuedAt) => ({ field, issuedAt }))
  ))('uses only the generic field error when $field is missing and issuedAt is $issuedAt', async ({ field, issuedAt }) => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([{
      ...responsibilityClaimAttestation,
      decodedData: { ...responsibilityClaimAttestation.decodedData, [field]: undefined, issuedAt },
    }])
    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')
    await waitFor(() => expect(screen.getByText('Needs review')).toBeInTheDocument())
    expect(screen.getByText('Responsibility claim is missing required fields.')).toBeInTheDocument()
    expect(screen.queryByText('Responsibility claim issuedAt is missing or invalid.')).not.toBeInTheDocument()
  })

  it.each([null, BigInt(100), BigInt(200)])('skips window errors for an unauthorized key with start %s', async (anchoredFrom) => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([responsibilityClaimAttestation])
    mockGetControllerAuthorization.mockResolvedValueOnce({ authorized: false, anchoredFrom, until: null })
    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')
    await waitFor(() => expect(screen.getByText('Needs review')).toBeInTheDocument())
    expect(screen.getByText('Attester is not an authorized controller for the responsible party.')).toBeInTheDocument()
    expect(screen.queryByText("Claim was issued outside the controller's authorization window.")).not.toBeInTheDocument()
    expect(screen.queryByText('Controller authorization window could not be established.')).not.toBeInTheDocument()
  })

  it('shows the window check and failure reason for non-website responsibility claims', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([{
      ...responsibilityClaimAttestation,
      decodedData: { ...responsibilityClaimAttestation.decodedData, responsibleParty: `did:pkh:eip155:66238:${attestation.attester}`, issuedAt: 99 },
    }])
    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')
    await waitFor(() => expect(screen.getByText('Needs review')).toBeInTheDocument())
    expect(screen.getByText('Issued during authorization window')).toBeInTheDocument()
    expect(screen.getByText("Claim was issued outside the controller's authorization window.")).toBeInTheDocument()
  })

  it('does not verify a claim when the authorization lookup fails', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([responsibilityClaimAttestation])
    mockGetControllerAuthorization.mockRejectedValueOnce(new Error('Authorization unavailable'))
    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')
    await waitFor(() => expect(screen.getByText('Needs review')).toBeInTheDocument())
    expect(screen.getByText('Authorization unavailable')).toBeInTheDocument()
  })

  it('marks revoked responsibility claims as Needs review', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([
      { ...responsibilityClaimAttestation, revocationTime: 1700000000 },
    ])

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('Needs review')).toBeInTheDocument()
    })
    expect(screen.getByText('Responsibility claim has been revoked.')).toBeInTheDocument()
  })

  it('does not count untrusted security assessments as verified', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([securityAssessmentAttestation])

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('Security Assessments')).toBeInTheDocument()
    })
    const section = screen.getByText('Security Assessments').closest('section')!
    expect(within(section).getByText('verified').previousElementSibling).toHaveTextContent('0')
  })

  it('counts trusted security assessments as verified', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([
      { ...securityAssessmentAttestation, attester: attestation.attester },
    ])
    mockGetPublicTrustAnchors.mockResolvedValue({
      version: 1,
      updatedAt: '',
      widgetOrigins: [],
      chains: {},
      registries: [
        {
          type: 'approved-issuers',
          issuers: [
            {
              address: attestation.attester,
              label: 'Approved issuer',
              schemas: ['security-assessment'],
              status: 'active',
              validFrom: '',
            },
          ],
        },
      ],
    })

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('Security Assessments')).toBeInTheDocument()
    })
    const section = screen.getByText('Security Assessments').closest('section')!
    expect(within(section).getByText('verified').previousElementSibling).toHaveTextContent('1')
  })

  it.each([
    ['did:web:example.com', 'Web Domain / URL'],
    ['did:jwk:eyJrdHkiOiJPS1AifQ', 'JWK Key'],
    ['did:handle:twitter:exampleuser', 'Social Handle'],
    ['did:unknown:foo', 'ID'],
  ])('shows subject type %s → %s', async (subjectDid, badgeLabel) => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([])
    render(<VerifyPage />)
    searchAndVerify(subjectDid)

    await waitFor(() => {
      expect(screen.getByText(badgeLabel)).toBeInTheDocument()
    })
  })

  it('hashes an uploaded file into an artifact DID', async () => {
    render(<VerifyPage />)
    const file = new File(['{"hello":"world"}'], 'artifact.json', { type: 'application/json' })
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => new TextEncoder().encode('{"hello":"world"}').buffer,
    })
    const input = screen.getByLabelText('Upload artifact file')
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(screen.getByLabelText('Search DID')).toHaveValue('did:artifact:bafkreifromjson')
    })
    expect(screen.getByText(/Detected: Artifact/)).toBeInTheDocument()
  })

  it('shows a generic fetch error when attestation loading rejects a non-Error', async () => {
    mockGetVerifiedAttestations.mockRejectedValueOnce('network down')
    render(<VerifyPage />)
    searchAndVerify('did:web:example.com')

    await waitFor(() => {
      expect(screen.getByText('Failed to fetch attestations.')).toBeInTheDocument()
    })
  })

  it('shows authorization check error when the domain lookup fails', async () => {
    mockGetVerifiedAttestations.mockResolvedValue([])
    mockGetControllerConfirmation.mockRejectedValueOnce(new Error('Controller lookup failed'))

    render(<VerifyPage />)
    searchAndVerify('did:pkh:eip155:66238:0x1234567890123456789012345678901234567890')

    await waitFor(() => {
      expect(screen.getByLabelText('Check key authorizations')).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText('Check key authorizations'), {
      target: { value: 'oma3.org' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^check$/i }))

    await waitFor(() => {
      expect(screen.getByText('Controller lookup failed')).toBeInTheDocument()
    })
  })

  it('accepts responsibilityType as a scalar string', async () => {
    mockGetVerifiedAttestations.mockResolvedValueOnce([
      {
        ...responsibilityClaimAttestation,
        decodedData: {
          ...responsibilityClaimAttestation.decodedData,
          responsibilityType: 'maintainer',
        },
      },
    ])
    mockGetControllerConfirmation.mockResolvedValue({
      subject: { did: 'did:web:example.com', label: 'example.com' },
      domain: 'example.com',
      controllerKeys: [
        {
          id: `did:pkh:eip155:66238:0x${'1'.repeat(40)}`,
          canonicalId: 'did:pkh:eip155:66238:0x123',
          label: '0x123',
          sources: ['dns-txt'],
          basic: true,
        },
      ],
      evidence: [],
      approvedIssuer: { status: 'not-configured', checkedIdentifiers: [], registryUrl: null },
      warnings: [],
    })

    render(<VerifyPage />)
    searchAndVerify('did:artifact:bafkreiabc')

    await waitFor(() => {
      expect(screen.getByText('maintainer')).toBeInTheDocument()
    })
  })
})
