// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Prompt } from '@cairn/shared'
import { useCategoryPrompts } from './prompts.ts'

// A new user for each test: picks that couldn't be stored are kept per user for the page's lifetime.
const me = vi.hoisted(() => ({ id: 'u0', n: 0 }))
vi.mock('../auth/useAuth.ts', () => ({ useMe: () => ({ data: { id: me.id } }) }))
beforeEach(() => {
  me.id = `u${++me.n}`
})

const prompts = [
  { id: 'p1', categoryId: 'c1' },
  { id: 'p2', categoryId: 'c2' },
] as Prompt[]

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('useCategoryPrompts', () => {
  it('works for the session when localStorage is blocked', () => {
    const blocked = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
    const { result } = renderHook(() => useCategoryPrompts(prompts))
    expect(result.current.categoryId).toBeNull()
    act(() => result.current.choose('c1'))
    expect(result.current.categoryId).toBe('c1')
    act(() => result.current.choose(null))
    expect(result.current.categoryId).toBeNull()
  })

  it('remembers the pick on this device', () => {
    const { result } = renderHook(() => useCategoryPrompts(prompts))
    act(() => result.current.choose('c2'))
    expect(renderHook(() => useCategoryPrompts(prompts)).result.current.categoryId).toBe('c2')
  })
})
