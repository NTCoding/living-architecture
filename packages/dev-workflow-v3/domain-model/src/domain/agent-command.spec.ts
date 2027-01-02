import { describe, expect, it } from 'vitest'
import { AgentCommand } from './agent-command'

const WORKSPACE = '/home/ada/shop/.factory/worktrees/issue-1'

function refusalOf(command: string, directory: string | null = null): string | null {
  return AgentCommand.parse({
    command,
    workspacePath: WORKSPACE,
    directory,
    readOnly: false,
  }).refusal()
}

function refusalWhenReading(command: string): string | null {
  return AgentCommand.parse({
    command,
    workspacePath: WORKSPACE,
    directory: null,
    readOnly: true,
  }).refusal()
}

describe('AgentCommand', () => {
  it.each(['--no-verify', '--force', '--hard'])('refuses a command with the flag %s', (flag) => {
    expect(refusalOf(`git commit ${flag} -m "x"`)).toBe(`Refused: the flag ${flag} is forbidden.`)
  })

  it('refuses the start of a forbidden flag', () => {
    expect(refusalOf('git commit --no-veri -m x')).toBe(
      'Refused: the flag --no-verify is forbidden.',
    )
  })

  it.each(['HUSKY=0 git commit -m x', 'env GIT_DIR=/x git status', 'export HUSKY=0'])(
    'refuses the variable in "%s"',
    (command) => {
      expect(refusalOf(command)).toContain('changes how git works or turns its hooks off.')
    },
  )

  it.each([
    'git push origin issue-564',
    'git   push',
    'git -C . push',
    'git --no-pager push',
    'pnpm nx build && git push',
    'echo done;git push',
    'bash -c "git push"',
    'find . -exec git push ;',
  ])('refuses %s because the workflow does it', (command) => {
    expect(refusalOf(command)).toBe(
      'Refused: the workflow pushes the branch and opens the pull request, not you.',
    )
  })

  it.each([
    'gh pr create --title "issue 564"',
    'gh api repos/x/y/issues/1/comments',
    'gh issue close 1',
    'gh auth token',
  ])('refuses %s because only the workflow writes to GitHub', (command) => {
    expect(refusalOf(command)).toBe(
      'Refused: the workflow writes to GitHub, not you. You may read an issue with `gh issue view`.',
    )
  })

  it.each([
    'git -c core.hooksPath=/dev/null commit -m x',
    'git --git-dir=/x status',
    'git -c alias.p=push p',
  ])('refuses %s because it changes the configuration', (command) => {
    expect(refusalOf(command)).toBe('Refused: use git with the configuration of the repository.')
  })

  it.each(['git commit -n -m x', 'git commit -anm x', 'git commit -qn'])(
    'refuses %s because it skips the hooks',
    (command) => {
      expect(refusalOf(command)).toBe(
        'Refused: the flag -n is forbidden. A commit has to pass the hooks.',
      )
    },
  )

  it.each(['git stash', 'git stash pop', 'git stash push -u'])(
    'refuses %s because all worktrees share the stash',
    (command) => {
      expect(refusalOf(command)).toBe(
        'Refused: all worktrees share one stash. Make a commit instead.',
      )
    },
  )

  it.each([
    'cat ../../../src/order.ts',
    'cat /home/ada/shop/src/order.ts',
    'cd ../../.. && git status',
    'cd && ls',
    'cat ~/.ssh/id_rsa',
    'git -C /home/ada/shop log',
    'echo x > /home/ada/shop/a.ts',
    'pnpm nx test --outputFile=/home/ada/x',
  ])('refuses %s because it leaves the worktree', (command) => {
    expect(refusalOf(command)).toContain('is outside your worktree.')
  })

  it('refuses a folder outside the worktree', () => {
    expect(refusalOf('ls', '/home/ada/shop')).toBe(
      `Refused: /home/ada/shop is outside your worktree. Work in ${WORKSPACE} only.`,
    )
  })

  it('follows the folder that the command changes to', () => {
    expect(refusalOf('cd packages/orders && cat ../a.ts')).toBeNull()
  })

  it.each(['cat .env', 'cp apps/cli/.env.local x', 'git show HEAD:.env', 'cat < .env'])(
    'refuses %s because the file may contain secrets',
    (command) => {
      expect(refusalOf(command)).toBe('Refused: a .env file may contain secrets.')
    },
  )

  it.each([
    'pnpm nx role-check riviere-extract-ts-domain-model 2>&1 | tail -25',
    'pnpm lint:md | tail -25',
    'pnpm tsx packages/riviere-role-enforcement/role-enforcement-bin.ts | grep error',
  ])('refuses the piped check %s', (command) => {
    expect(refusalOf(command)).toContain('Refused: never run checks through')
  })

  it.each([
    'pnpm nx test dev-workflow-v3',
    'pnpm nx lint cli > /tmp/lint.log 2>&1',
    'rg -n test . | head',
    'git log --oneline -n 5',
    'git -C packages/orders diff main...HEAD',
    'git commit -m "feat: add the pusher, not --force"',
    `git commit -am 'fix: never run git push'`,
    'git stash list',
    'gh issue view 12',
    'gh --version',
    'rg gh src',
    'sed -i "" s/a/b/ src/order.ts',
    'git',
    '',
  ])('allows the command "%s"', (command) => {
    expect(refusalOf(command)).toBeNull()
  })

  it.each([
    'git diff HEAD~1 -- src | head -50',
    'git log --oneline',
    'git show HEAD:src/order.ts 2>/dev/null',
    'gh issue view 12',
    'rg -l order src | xargs cat',
    `sed -n '1,20p' src/order.ts`,
    'for file in a b; do cat $file; done',
    'bash -c "ls src"',
    'find . -name order.ts',
    'git log --oneline -5 && git branch -a | head -20',
    'git branch --all --contains 4d83240f6',
    'git branch',
  ])('lets a reading agent run "%s"', (command) => {
    expect(refusalWhenReading(command)).toBeNull()
  })

  it.each([
    ['echo x > src/order.ts', "Refused: you may only read, so don't write to src/order.ts."],
    ['find . -name x -delete', 'Refused: you may only read, and find -delete writes.'],
    ['git diff --output=x', 'Refused: you may only read, and git --output=x writes.'],
    [`sed -i '' s/a/b/ x`, 'Refused: you may only read, and sed -i writes.'],
  ])('refuses "%s" for a reading agent', (command, refusal) => {
    expect(refusalWhenReading(command)).toBe(refusal)
  })

  it.each([
    ['git commit -m x', 'commit'],
    ['git checkout main', 'checkout'],
    ['git branch new-branch', 'branch'],
    ['git branch -v new-branch', 'branch'],
    ['git branch -D old-branch', 'branch'],
  ])('refuses "%s" for a reading agent and says what it can use', (command, subcommand) => {
    expect(refusalWhenReading(command)).toBe(
      `Refused: you may only read, and git ${subcommand} may write. Use git log, git show, git diff, git grep or git branch --all.`,
    )
  })

  it.each(['rm -rf src', 'node -e "x"', 'bash -c "touch x"', 'pnpm install'])(
    'refuses the unknown program in "%s" for a reading agent',
    (command) => {
      expect(refusalWhenReading(command)).toContain('may write. Use git, gh issue view, rg')
    },
  )

  it('knows the files that the shell writes to', () => {
    const command = AgentCommand.parse({
      command: 'echo x > a.ts 2> /dev/null',
      workspacePath: WORKSPACE,
      directory: null,
      readOnly: false,
    })

    expect(command.outputs()).toStrictEqual(['a.ts'])
  })
})
