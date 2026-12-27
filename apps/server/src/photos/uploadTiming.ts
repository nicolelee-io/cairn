/** An upload that keeps the user waiting this long leaves a line in the log. */
export const SLOW_UPLOAD_MS = 5000

export interface UploadTiming {
  bytes: number
  /** From the request's headers to its last byte. */
  receiveMs: number
  /** Decoding, resizing, storing and recording the photo. */
  processMs: number
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`

/**
 * The log line for a slow upload, or null for a normal one. Sizes and times only: a file name can
 * say something about the photo. If a user waited and nothing was logged, the time went before the
 * request reached the server (or on the way back), such as in a proxy or tunnel.
 */
export function slowUploadLine({ bytes, receiveMs, processMs }: UploadTiming): string | null {
  if (receiveMs + processMs < SLOW_UPLOAD_MS) return null
  const mb = (bytes / 1024 / 1024).toFixed(1)
  return `slow photo upload: ${mb} MB, received in ${seconds(receiveMs)}, processed in ${seconds(processMs)}`
}
