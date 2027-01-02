# data-access-storage

## Purpose

Domain-aware persistence backend, storage format codec, or deterministic fixture factory that supports an `aggregate-repository` or `query-model-loader` inside `features/{feature}/data-access/{concept}/`.

## Rules

- Lives in `features/{feature}/data-access/{concept}/`.
- Encapsulates subdomain-specific persistence formats (such as git-PRD YAML/Markdown layouts or JSON fixture stores), in-memory/browser storage backends, or canonical demo seed builders.
- Delegates raw transport or filesystem I/O to pure `external-client-service` helpers under `infra/external-clients/{client}/`.
- Never contains business rules or domain invariants; callers are limited to repositories, loaders, storage helpers, composition roots (`main`), and local browser clients (`ui-client`).
