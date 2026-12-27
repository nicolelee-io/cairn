import { cn } from '../lib/cn.ts'

/**
 * A thin progress bar. `value` is 0..1; leave it out while something is working with no known end,
 * and the whole bar pulses. Drawn by hand: the browser's own bar loses its colour and its movement
 * under Tailwind's reset.
 */
export function ProgressBar({ value, className }: { value?: number; className?: string }) {
  return (
    <progress
      value={value}
      className={cn(
        'h-1 appearance-none overflow-hidden rounded-full bg-surface-container-highest',
        '[&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-primary',
        value === undefined && 'bg-primary motion-safe:animate-pulse',
        className,
      )}
    />
  )
}
