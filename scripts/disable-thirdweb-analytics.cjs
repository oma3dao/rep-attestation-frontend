// Thirdweb 5 routes wallet, login and transaction telemetry through this
// module. Keep its async API without sending events or changing global fetch.
module.exports = function disableThirdwebAnalytics() {
  return this.resourcePath.includes("dist/cjs/") || this.resourcePath.includes("dist\\cjs\\")
    ? "exports.track = async function track() {}"
    : "export async function track() {}"
}
