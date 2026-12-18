"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

const noticeKey = "omatrust:privacy-notice:v1"

export function PrivacyFooter() {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)
  const [reopened, setReopened] = useState(false)

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(noticeKey) !== "dismissed")
    } catch {
      setVisible(true)
    }
  }, [])

  function dismiss(remember: boolean) {
    try {
      if (remember) localStorage.setItem(noticeKey, "dismissed")
      else localStorage.removeItem(noticeKey)
    } catch {
      // The notice can still be dismissed when storage is blocked.
    }
    setVisible(false)
    setReopened(false)
  }

  return (
    <footer className="border-t px-4 py-6 text-sm">
      <nav aria-label="Help and privacy" className="flex flex-wrap justify-center gap-6 underline-offset-4">
        <Link className="hover:underline" href="/privacy" onClick={() => setReopened(false)}>Privacy Policy</Link>
        <button className="hover:underline" onClick={() => setReopened(true)}>Privacy settings</button>
        <a className="hover:underline" href="mailto:info@oma3.org?subject=OMATrust%20Portal%20support">Support</a>
      </nav>
      {(reopened || (visible && pathname !== "/privacy")) && (
        <section aria-labelledby="privacy-title" className="fixed inset-x-3 bottom-3 z-40 max-h-[75dvh] overflow-auto rounded-xl border bg-background p-5 shadow-xl sm:left-auto sm:right-6 sm:max-w-md">
          <h2 id="privacy-title" className="font-semibold">Your privacy</h2>
          <p className="my-3 leading-relaxed">
            We use cookies and browser storage for sign-in and wallet connections.
            Published blockchain records can be public and permanent.{" "}
            <Link className="underline" href="/privacy" onClick={() => setReopened(false)}>Read the privacy policy</Link>
          </p>
          <p className="mb-3">Hide this notice on future visits? Your choice only affects when this notice appears.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => dismiss(false)}>Just this visit</Button>
            <Button variant="outline" onClick={() => dismiss(true)}>Remember</Button>
          </div>
        </section>
      )}
    </footer>
  )
}
