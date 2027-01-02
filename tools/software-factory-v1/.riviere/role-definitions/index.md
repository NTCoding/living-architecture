# Software Factory v1 Role Definitions

- [ADR-001: Folder Structure and Rivière Roles](../../docs/architecture/ADR-001-folder-structure-and-roles.md) — Canonical directory layout and dependency boundaries
- [Role enforcement configuration](../role-enforcement.config.ts) — Executable location, dependency, and role rules
- [Design trade-off annotation](design-trade-off.md) — Approved deviation marker when a role principle has an explicit trade-off
- [Data-access storage](data-access-storage.md) — Domain-aware persistence backends, format codecs, and fixture seed builders under `data-access/{concept}/`
- [Data-access model](data-access-model.md) — Persistence record and option contracts shared across `data-access/{concept}/` and composition roots
