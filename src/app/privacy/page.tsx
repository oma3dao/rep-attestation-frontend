export const metadata = { title: "Privacy Policy | OMATrust Portal" }

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-6 py-12 leading-7 [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold">
      <h1 className="mb-5 text-3xl font-bold">Privacy Policy</h1>
      <p>
        OMA3, a Swiss association based in Zug, provides the OMATrust Portal.
        You can use the portal to look up, verify and publish attestations.
      </p>
      <h2>Accounts and verification</h2>
      <p>
        The portal uses your account details, wallet address and signatures to
        sign you in and check your authority to publish. When you look up or
        verify a record, we send the identifiers you enter to the services
        that retrieve records and check evidence. Wallet providers such as
        Thirdweb and blockchain network providers may receive your IP address,
        wallet address and request details. The portal disables Thirdweb’s
        SDK analytics events for wallet connections and transactions.
      </p>
      <h2>Public blockchain records</h2>
      <p>
        Anyone may read and copy information you publish on a public blockchain,
        including wallet addresses and attestation data. Revoking an attestation
        does not erase its history. Check each field before signing and keep
        private information out of public records.
      </p>
      <h2>Cookies and browser storage</h2>
      <p>
        Session cookies and wallet storage help keep you signed in and reconnect
        your wallet. We also use session storage to remember when you close the
        beta banner. If you choose Remember, we store your dismissal of the
        privacy notice until you clear site data or select Just this visit in
        Privacy settings below. Just this visit hides the notice until the next
        page reload. This choice only controls the notice. It does not change
        what wallet providers receive. Clearing site data may disconnect your wallet.
      </p>
      <h2>Privacy requests</h2>
      <p>
        Contact OMA3 at <a className="underline" href="mailto:info@oma3.org">info@oma3.org</a> to
        ask about data retention, request access, correction, deletion or a copy
        of your data, or object to or request limits on processing. If the GDPR
        applies, you can also lodge a complaint with a data protection authority.
        OMA3 cannot
        remove records from a public blockchain. Never send a private key or
        recovery phrase.
      </p>
    </article>
  )
}
