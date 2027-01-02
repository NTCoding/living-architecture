import { describe, expect, it } from 'vitest'
import { seatbeltProfile } from './seatbelt-profile'

function writeRulesOf(profile: string): readonly string[] {
  return profile.split('\n').filter((rule) => rule.includes('file-write*'))
}

const nothing = {
  writableFolders: [],
  protectedFolders: [],
  writableInProtected: { folders: [], files: [] },
}

describe('seatbeltProfile', () => {
  it('denies everything that no rule allows', () => {
    expect(seatbeltProfile(nothing).split('\n').slice(0, 2)).toStrictEqual([
      '(version 1)',
      '(deny default)',
    ])
  })

  it('puts the exceptions after the folders that they are in', () => {
    const profile = seatbeltProfile({
      writableFolders: ['/scratch'],
      protectedFolders: ['/shop'],
      writableInProtected: { folders: ['/shop/worktree'], files: ['/shop/.git/refs/stash'] },
    })

    expect(writeRulesOf(profile).slice(0, 4)).toStrictEqual([
      '(allow file-write* (subpath "/scratch"))',
      '(deny file-write* (subpath "/shop"))',
      '(allow file-write* (subpath "/shop/worktree"))',
      '(allow file-write* (literal "/shop/.git/refs/stash"))',
    ])
  })

  it('denies the files with secrets last', () => {
    expect(seatbeltProfile(nothing).split('\n').at(-1)).toBe(
      String.raw`(deny file-read-data file-write* (regex #"/\.env(\.[^/]*)?$"))`,
    )
  })

  it('quotes a path with a quote', () => {
    expect(seatbeltProfile({ ...nothing, writableFolders: ['/a"b'] })).toContain(
      String.raw`(subpath "/a\"b")`,
    )
  })
})
