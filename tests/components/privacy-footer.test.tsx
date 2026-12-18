import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { usePathname } from "next/navigation"
import { PrivacyFooter } from "@/components/privacy-footer"
import PrivacyPage from "@/app/privacy/page"

vi.mock("next/navigation", () => ({ usePathname: vi.fn(() => "/") }))

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  vi.mocked(usePathname).mockReturnValue("/")
})

const notice = () => screen.queryByRole("region", { name: "Your privacy" })
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }))

it("remembers dismissal across visits and lets users undo it", () => {
  const first = render(<PrivacyFooter />)
  expect(notice()).toBeInTheDocument()
  click("Remember")
  first.unmount()
  const second = render(<PrivacyFooter />)
  expect(notice()).toBeNull()
  click("Privacy settings")
  click("Just this visit")
  expect(notice()).toBeNull()
  second.unmount()
  render(<PrivacyFooter />)
  expect(notice()).toBeInTheDocument()
})

it("keeps the policy readable and support available without dismissal", () => {
  vi.mocked(usePathname).mockReturnValue("/privacy")
  render(<><PrivacyPage /><PrivacyFooter /></>)
  expect(notice()).toBeNull()
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Privacy Policy")
  expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy")
  expect(screen.getByRole("link", { name: "Support" }).getAttribute("href")).toMatch(/^mailto:info@oma3.org/)
  click("Privacy settings")
  expect(notice()).toBeInTheDocument()
})

it("allows dismissal when browser storage is blocked", () => {
  const blocked = () => { throw new Error("Storage blocked") }
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked)
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked)
  render(<PrivacyFooter />)
  click("Remember")
  expect(notice()).toBeNull()
})
