import { createRequire } from "node:module"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { expect, it, vi } from "vitest"
import config from "../next.config"

// Exercise the actual SDK imports so a Thirdweb upgrade that bypasses the
// loader fails this test. No credentials or network access are needed.
it("suppresses bundled Thirdweb events while allowing RPC requests", async () => {
  const require = createRequire(import.meta.url)
  const bundled = require("next/dist/compiled/webpack/webpack")
  bundled.init()
  const output = mkdtempSync(path.join(tmpdir(), "portal-analytics-"))
  const sdk = path.resolve("node_modules/thirdweb/dist/esm")
  const settings = config.webpack!({
    module: { rules: [] }, resolve: {}, externals: [],
  }, {} as Parameters<NonNullable<typeof config.webpack>>[1])
  try {
    const entries = {
      connect: "analytics/track/connect.js",
      login: "analytics/track/siwe.js",
      transaction: "analytics/track/transaction.js",
      rpc: "utils/fetch.js",
    }
    await new Promise<void>((resolve, reject) => {
      bundled.webpack({
        mode: "development",
        devtool: false,
        module: settings.module,
        entry: Object.fromEntries(Object.entries(entries).map(([key, file]) => [key, path.join(sdk, file)])),
        output: { path: output, filename: "[name].cjs", library: { type: "commonjs2" } },
      }, (error: Error | null, stats: { hasErrors(): boolean }) => {
        if (error || stats.hasErrors()) reject(error ?? new Error(String(stats)))
        else resolve()
      })
    })
    const request = vi.fn(async () => new Response("{}"))
    vi.stubGlobal("fetch", request)
    const load = (name: string) => require(path.join(output, name + ".cjs"))
    const event = { client: { clientId: "test" }, walletAddress: "0x1", walletType: "mock", chainId: 1 }
    await load("connect").trackConnect(event)
    await load("login").trackLogin(event)
    await load("transaction").trackTransaction(event)
    expect(request).not.toHaveBeenCalled()
    const url = "https://1.rpc.thirdweb.com/test"
    await load("rpc").getClientFetch(event.client)(url)
    expect(request).toHaveBeenCalledWith(url, expect.anything())
  } finally {
    vi.unstubAllGlobals()
    rmSync(output, { recursive: true, force: true })
  }
}, 30000)
