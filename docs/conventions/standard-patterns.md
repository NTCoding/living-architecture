# Design patterns

## SP-001: Zod for Branded Types

When creating branded types, use Zod.

Why: standard library, battle-tested, clean API, codebase consistency, avoid building ad-hoc solution

## SP-002: Discriminated Unions for Mixed Return Types

When a function needs to return different primitive types (e.g., `string | number | boolean`), wrap them in a discriminated union.

Why: The `sonarjs/function-return-type` rule (S3800) requires functions to return the same type at all return points. A simple union violates this because each `return` statement returns a different concrete type.

```typescript
// ❌ Violates sonarjs/function-return-type
function extractValue(): string | number | boolean {
  if (isString) return 'hello'  // returns string
  if (isNumber) return 42       // returns number
  return true                   // returns boolean
}

// ✅ Satisfies the rule - all return points return LiteralResult
type LiteralResult =
  | { kind: 'string'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }

function extractValue(): LiteralResult {
  if (isString) return { kind: 'string', value: 'hello' }
  if (isNumber) return { kind: 'number', value: 42 }
  return { kind: 'boolean', value: true }
}
```

Benefits:
- Each return point returns the same structural type (`{ kind, value }`)
- Type-safe access via discriminator: `if (result.kind === 'string') result.value` is typed as `string`
- Explicit about what was extracted

## SP-003: Role Annotations in Enforced Packages

Every exported declaration in a role-enforced package must have a role annotation.

```typescript
/** @riviere-role command-use-case */
export class EnrichComponent {
  constructor(private readonly repository: GraphRepository) {}

  async execute(input: EnrichComponentInput): Promise<EnrichComponentResult> {
    // ...
  }
}
```

See `.riviere/role-enforcement.config.ts` for allowed roles per location.
See `.riviere/role-selection-guide.md` for classification decisions.

## SP-004: The Confirmation Page

A finished state is a confirmation page, not a sentence dropped into a panel. It has four parts, in this order: a success mark from the existing icon set at the page's focal size; the confirmation as a headline at display size, stating what is finished; one short second-person line saying nothing more is needed, for example `Nothing else is needed from you.`; and a short list of the options that genuinely remain, for example `Edit any document from the side rail.` and `Look at the milestone tickets.`

The rule: a finished state states what is finished, that nothing more is needed, and what the options are. It carries no table, no file list, no dates and no counts, and it lists only options the app actually offers. `apps/web/src/design-system/DESIGN-SYSTEM.md` references this pattern; do not write a second version of it.
