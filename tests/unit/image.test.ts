import { describe, expect, it, vi } from 'vitest'
import { canStoreExtra, dataUrlBytes, fitWithin, nextQuality } from '@/utils/image'

describe('fitWithin', () => {
  it('leaves small images alone', () => expect(fitWithin(800, 600, 1200)).toEqual({ width: 800, height: 600 }))
  it('scales landscape by width', () => expect(fitWithin(4000, 3000, 1200)).toEqual({ width: 1200, height: 900 }))
  it('scales portrait by height', () => expect(fitWithin(3000, 4000, 1200)).toEqual({ width: 900, height: 1200 }))
  it('never returns 0 for extreme ratios', () => expect(fitWithin(100000, 10, 1200)).toEqual({ width: 1200, height: 1 }))
  it('survives invalid sizes', () => expect(fitWithin(0, 0)).toEqual({ width: 1, height: 1 }))
  it('keeps exactly-max images', () => expect(fitWithin(1200, 1200, 1200)).toEqual({ width: 1200, height: 1200 }))
})

describe('nextQuality', () => {
  it('steps down and gives up at the floor', () => {
    expect(nextQuality(0.82)).toBe(0.7)
    expect(nextQuality(0.7)).toBe(0.58)
    expect(nextQuality(0.46)).toBeNull()
  })
})

describe('dataUrlBytes', () => {
  it('counts base64 payload bytes', () => {
    expect(dataUrlBytes('data:image/jpeg;base64,QUJD')).toBe(3)
    expect(dataUrlBytes('data:image/jpeg;base64,QUI=')).toBe(2)
    expect(dataUrlBytes('data:image/jpeg;base64,QQ==')).toBe(1)
  })
})

describe('canStoreExtra', () => {
  it('writes and cleans up its probe', () => {
    expect(canStoreExtra(1000, 'probe-test')).toBe(true)
    expect(localStorage.getItem('probe-test')).toBeNull()
  })
  it('reports false when storage throws', () => {
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    try { expect(canStoreExtra(10, 'probe-test')).toBe(false) } finally { spy.mockRestore() }
  })
})
