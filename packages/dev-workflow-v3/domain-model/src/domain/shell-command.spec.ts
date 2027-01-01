import { describe, expect, it } from 'vitest'
import { ShellCommand } from './shell-command'

function namesIn(text: string): readonly string[] {
  return ShellCommand.parse(text)
    .programs()
    .map((program) => program.name())
}

function argumentsIn(text: string): readonly (readonly string[])[] {
  return ShellCommand.parse(text)
    .programs()
    .map((program) => program.arguments())
}

describe('ShellCommand', () => {
  it.each([
    ['git status', ['git']],
    ['git add . && git commit -m x', ['git', 'git']],
    ['rg order | head -5; ls', ['rg', 'head', 'ls']],
    ['cd src\nls &', ['cd', 'ls']],
    ['echo $(git push) `ls`', ['echo', 'git', 'ls']],
    ['/usr/bin/git push', ['git']],
    ['', []],
  ])('finds every program of "%s"', (text, names) => {
    expect(namesIn(text)).toStrictEqual(names)
  })

  it.each([
    ['env HUSKY=0 git push', 'git'],
    ['timeout 60 git push', 'git'],
    ['ls | xargs -n 1 -I {} git push', 'git'],
    ['if true; then git push; fi', 'git'],
  ])('finds the program behind the starter in "%s"', (text, name) => {
    expect(namesIn(text)).toContain(name)
  })

  it.each([
    `bash -lc 'git push'`,
    `eval "git push"`,
    `echo "now $(git push)"`,
    'echo "`git push`"',
  ])('finds the program inside the text of %s', (text) => {
    expect(namesIn(text)).toContain('git')
  })

  it('reads a quoted text as one argument', () => {
    expect(
      argumentsIn(`git commit -m "feat: say \\"git push\\"" -m 'more; text' a\\ b`),
    ).toStrictEqual([['commit', '-m', 'feat: say "git push"', '-m', 'more; text', 'a b']])
  })

  it.each([['git \\\n  push'], ['git pu\\\nsh'], ['git push \\\n']])(
    'leaves out the continued line in %j',
    (text) => {
      expect(argumentsIn(text)).toStrictEqual([['push']])
    },
  )

  it('reads a text without a closing quote', () => {
    expect(argumentsIn(`echo it's`)).toStrictEqual([['its']])
  })

  it.each([
    ['echo x > a.ts', ['a.ts']],
    ['echo x >>a.ts 2> b.log', ['a.ts', 'b.log']],
    ['> a.ts', ['a.ts']],
    ['pnpm nx test 2>&1', []],
  ])('finds the files that "%s" writes to', (text, outputs) => {
    const [program] = ShellCommand.parse(text).programs()

    expect(program?.outputs()).toStrictEqual(outputs)
  })
})
