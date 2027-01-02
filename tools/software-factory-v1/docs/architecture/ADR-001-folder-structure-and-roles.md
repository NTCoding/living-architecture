# ADR-001: Software Factory v1 Folder Structure and Rivière Roles

**Status:** Accepted

## Sources of Truth

- **Architecture decision:** this ADR
- **Executable enforcement:** [Rivière role definitions](../../.riviere/role-definitions/index.md), configured by [`role-enforcement.config.ts`](../../.riviere/role-enforcement.config.ts)

This ADR and the executable configuration under `tools/software-factory-v1/.riviere/` implement the same rules and must remain aligned.

## Package Placement

Every package under `tools/software-factory-v1/` declared in root `pnpm-workspace.yaml` must have exactly one role-enforcement configuration or be explicitly listed as unassigned.

```text
tools/software-factory-v1/
├── apps/
│   ├── bff/
│   ├── cli/
│   └── web/
└── packages/
    └── {subdomain}/
        ├── published-language/
        ├── domain-model/
        └── use-cases/
```

The executable package assignments in `tools/software-factory-v1/.riviere/role-enforcement.config.ts` are:

```typescript
'packages/{subdomain}/published-language': publishedLanguage,
'packages/{subdomain}/domain-model': domainModel,
'packages/{subdomain}/use-cases': useCases,
'apps/bff': bffApp,
'apps/cli': cliApp,
'apps/web': webApp,
```

### Subdomains

Five bounded subdomains live under `packages/{subdomain}/`:

- `planning`
- `issue-tracking`
- `execution-telemetry`
- `kanban-boards`
- `inbox`

Rules across subdomains and layers:

- `published-language` packages may import only `published-language` packages (never `domain-model`, `use-cases`, or apps).
- `domain-model` packages may import `published-language` packages from any subdomain (never another `domain-model`, `use-cases`, or apps). Both `published-language` and `domain-model` must remain 100% browser-safe (zero Node built-in imports).
- `use-cases` packages may import their own subdomain's `domain-model` and any subdomain's `published-language`.
- `kanban-boards` and `inbox` must have zero cross-coupling: neither imports the other.
- `@software-factory/*` runtime code must never import `@living-architecture/*`.

## Subdomain Package Locations

### Published-Language Packages

```text
src/
└── published-language/
```

Roles: `published-language-schema`, `published-language-data-structure`, `published-language-union`, `published-language-parser`, `published-language-enumeration`, `published-language-enumeration-type`, `published-language-field-name`, `published-language-annotation`, `value-object`, `domain-error`.

### Domain-Model Packages

```text
src/
└── domain/
```

Roles: `aggregate`, `aggregate-entity`, `value-object`, `domain-event`, `domain-port`, `domain-service`, `domain-facade`, `domain-error`.

### Use-Case Packages

```text
src/
├── features/
│   └── {feature}/
│       ├── commands/
│       ├── queries/
│       ├── data-access/
│       │   └── {concept}/
│       └── adapters/
│           └── {adapter}/
└── infra/
    └── external-clients/
        └── {client}/
```

Features are isolated and cannot import one another. Commands and queries may import sibling `data-access`, own subdomain `domain`, and any subdomain `published-language`. Data access hosts `aggregate-repository`, `query-model-loader`, `data-access-storage`, `data-access-model`, and `data-access-error`, and may import sibling query models, root `infra`, own subdomain `domain` (`aggregate`, `value-object`), and any subdomain `published-language`. Adapters may import root `infra`, own subdomain `domain` (`domain-port`), and any subdomain `published-language`. External clients in `infra/external-clients` have `importRules: { allow: {} }` and cannot import domain or `published-language` code.

## App Locations

### `apps/bff` (`bff-app.ts`)

```text
src/
├── features/
│   └── {feature}/
│       └── entrypoint/
│           ├── {entrypoint}/
│           └── _platform/
├── infra/
│   ├── http/
│   └── external-clients/
│       └── {client}/
└── shell/
```

Roles: `http-entrypoint`, `http-response-formatter`, `sse-stream-entrypoint`, `command-use-case-input`, `external-client-service`, `external-client-model`, `external-client-error`, `main`.

Entrypoints in `features/{feature}/entrypoint` call use cases directly (`allow` on subdomain `commands`, `queries`, `data-access`, `domain`, `published-language`). External clients and helpers under `infra/` follow `importRules: { allow: {} }` and cannot import subdomain code.

### `apps/cli` (`cli-app.ts`)

```text
src/
├── features/
│   └── {feature}/
│       └── entrypoint/
│           ├── {entrypoint}/
│           └── _platform/
│               └── cli/
├── infra/
│   ├── cli/
│   │   └── presentation/
│   └── external-clients/
│       └── {client}/
└── shell/
```

Roles follow the standard CLI pattern: `cli-entrypoint`, `cli-entrypoint-dependencies`, `cli-output-formatter`, `cli-output`, `cli-response-formatter`, `cli-response-writer`, `cli-error-handler`, `cli-error`, `command-input-factory`, `command-input-factory-dependencies`, `command-input-factory-input`, `entrypoint-cli-input-parser`, `entrypoint-cli-input-parser-dependencies`, `entrypoint-cli-input-parser-input`, `external-client-service`, `external-client-model`, `external-client-error`, `main`.

### `apps/web` (`web-app.ts`)

```text
src/
├── design-system/
│   ├── tokens/
│   └── primitives/
├── features/
│   └── {feature}/
├── runtime/
└── shell/
```

- `design-system/tokens`: `ui-design-system-token`
- `design-system/primitives`: `ui-design-system-primitive` (may import `design-system/tokens` only)
- `features/{feature}`: `ui-page`, `ui-component`, `ui-state-hook` (features are completely isolated from each other; may import `design-system`, `runtime`, and subdomain `published-language` only)
- `runtime`: `ui-client` (may import subdomain `use-cases` and `published-language`, never `features`)
- `shell`: `ui-shell` (wires `runtime`, `design-system`, and `features`)
