# data-access-model

## Purpose

A persistence DTO, storage option interface, or storage contract shared between `aggregate-repository`, `query-model-loader`, `data-access-storage`, and composition roots.

## Rules

- Lives in `features/{feature}/data-access/{concept}/`.
- Declares interfaces or type aliases only, with no business logic or external-client implementation.
- Keeps domain-typed storage records out of `infra/external-clients/`, which must remain free of `@software-factory/*` domain imports.
