import { describe, expect, it } from 'vitest'
import { ShellProgram } from './shell-program'

function programOf(text: string): ShellProgram {
  return ShellProgram.from(text.split(' '), ['out.txt'])
}

describe('ShellProgram', () => {
  it.each([
    ['git status', 'git'],
    ['/usr/bin/git status', 'git'],
    ['env HUSKY=0 git push', 'git'],
    ['timeout 60 git push', 'git'],
    ['xargs -n 1 -I {} git push', 'git'],
    ['HUSKY=0', ''],
  ])('finds the name in "%s"', (text, name) => {
    expect(programOf(text).name()).toBe(name)
  })

  it('has the arguments that come after its name', () => {
    expect(programOf('env A=1 git commit -m x').arguments()).toStrictEqual(['commit', '-m', 'x'])
  })

  it('has the variables that come before its name', () => {
    expect(programOf('env HUSKY=0 git commit A=1').assignments()).toStrictEqual(['HUSKY=0'])
  })

  it('has the files that the shell writes to', () => {
    expect(programOf('ls').outputs()).toStrictEqual(['out.txt'])
  })

  it('finds the calls of a program that another one starts', () => {
    expect(programOf('find . -exec /usr/bin/git push').callsOf('git')).toStrictEqual([['push']])
  })
})
