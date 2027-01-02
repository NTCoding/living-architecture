import type { PathLike } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { findFilesMatchingPatterns } from './find-files-matching-patterns'

function directory(name: string, symbolicLink = false) {
  return {
    isDirectory: () => true,
    isFile: () => false,
    isSymbolicLink: () => symbolicLink,
    name,
  }
}

function file(name: string) {
  return {
    isDirectory: () => false,
    isFile: () => true,
    isSymbolicLink: () => false,
    name,
  }
}

it('does not follow symbolic-link directories while finding files', () => {
  const readDirectory = vi.fn((directoryPath: PathLike) => {
    const path = directoryPath.toString()
    if (path === '/repo/packages') {
      return [directory('pkg-a'), directory('linked-package', true)]
    }
    if (path === '/repo/packages/pkg-a') {
      return [file('package.json')]
    }
    return []
  })

  const files = findFilesMatchingPatterns('/repo', ['packages/*/package.json'], [], readDirectory)

  expect(files).toStrictEqual(['packages/pkg-a/package.json'])
  expect(readDirectory).not.toHaveBeenCalledWith('/repo/packages/linked-package', expect.anything())
})

it('only opens directories that can contain a matching file', () => {
  const entries = new Map([
    ['/repo/packages', [directory('billing')]],
    ['/repo/packages/billing', [directory('use-cases')]],
    ['/repo/packages/billing/use-cases', [directory('dist'), file('package.json')]],
  ])
  const readDirectory = vi.fn((directoryPath: PathLike) => {
    const found = entries.get(directoryPath.toString())
    if (found === undefined) {
      throw new RangeError(`A build is deleting ${directoryPath.toString()}.`)
    }
    return found
  })

  const files = findFilesMatchingPatterns('/repo', ['packages/*/*/package.json'], [], readDirectory)

  expect(files).toStrictEqual(['packages/billing/use-cases/package.json'])
})

it('opens every directory below a pattern for all depths', () => {
  const entries = new Map([
    ['/repo/src', [directory('features')]],
    ['/repo/src/features', [directory('orders')]],
    ['/repo/src/features/orders', [file('order.ts')]],
  ])

  const files = findFilesMatchingPatterns(
    '/repo',
    ['src/**/*.ts'],
    [],
    (directoryPath) => entries.get(directoryPath.toString()) ?? [],
  )

  expect(files).toStrictEqual(['src/features/orders/order.ts'])
})
