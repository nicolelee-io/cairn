import { WeatherError, type WeatherProvider } from './provider.ts'

/**
 * Asks `primary` (the admin's chosen source) first and `secondary` (the other) only when the primary
 * fails or has nothing for that time, so one provider's outage or Google's 24-hour limit doesn't
 * leave an entry without weather. One source answers per lookup; readings are never mixed, and the
 * stored `source` says which one it was. When both come up empty the primary's outcome stands: its
 * failure is thrown (with the secondary's reason added if that failed too), its null is returned.
 */
export function withFallback(
  primary: WeatherProvider,
  secondary: WeatherProvider,
): WeatherProvider {
  return {
    async lookup(latitude, longitude, at, now) {
      let failure: WeatherError | undefined
      try {
        const row = await primary.lookup(latitude, longitude, at, now)
        if (row) return row
      } catch (e) {
        if (!(e instanceof WeatherError)) throw e
        failure = e
        console.warn(`weather: ${e.message}; trying the other source`)
      }
      try {
        const row = await secondary.lookup(latitude, longitude, at, now)
        if (row) return row
      } catch (e) {
        if (!(e instanceof WeatherError)) throw e
        if (failure) throw new WeatherError(`${failure.message}; then ${e.message}`)
        // The primary had nothing for that time; the secondary failing changes nothing.
        console.warn(`weather: fallback failed: ${e.message}`)
      }
      if (failure) throw failure
      return null
    },
  }
}
