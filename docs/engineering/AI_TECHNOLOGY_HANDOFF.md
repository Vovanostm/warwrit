# Warwrit technology guide

[ADR-0003](../architecture/0003-m0-m1-technology-baseline.md) defines the M1
stack. [ADR-0006](../architecture/0006-m1-renderer-babylon.md) supersedes its
renderer selection. Follow the [package boundaries](../../AGENTS.md#dependency-and-state-boundaries)
and [local setup](LOCAL_DEVELOPMENT.md#pinned-toolchain).

## Where to make changes

| Concern            | Implementation                                                                                                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language and build | [Strict TypeScript](../../tsconfig.base.json). Vite builds the [browser](../../apps/web/package.json) and [server](../../apps/server/package.json).                                                                                                |
| Browser            | [React](../../apps/web/src/main.tsx) composes the UI. Babylon.js renders the [battle scene](../../apps/web/src/combat-lab/sprite-battle-scene.ts) shared by the campaign and Combat Lab.                                                           |
| HTTP and identity  | [Fastify](../../apps/server/src/app.ts) serves the API. [OpenID Connect](../../apps/server/src/auth/routes.ts) handles sign-in. [Pino](../../apps/server/src/logger.ts) handles logging.                                                           |
| Persistence        | [Kysely and pg](../../apps/server/src/db/database.ts) run queries and transactions against PostgreSQL. [Compose](../../compose.yaml) provides local PostgreSQL and Dex.                                                                            |
| Realtime           | [Colyseus](../../apps/server/src/encounters/realtime.ts) runs a separate WebSocket listener in the server process. Fastify hooks start and stop it. The [browser SDK](../../apps/web/src/encounter/connection.ts) handles connection and recovery. |

## Changing encounter transport

Authenticate the player and verify company access before granting control.
A socket session identifies a connection. After reconnect, refresh the public
view and private control grant before accepting another order. Publish changes
only after the database transaction commits.

Test the affected failure modes, including duplicate commands, stale revisions,
deadline races, reconnect and restart. Verify that a finished encounter stays
final and an exact retry returns the saved receipt.

## Changing the stack

Keep feature work on the existing stack. Adding or replacing a framework or
runtime requires a measured need and an accepted ADR. Document the reproduction,
player impact, smallest viable fix, migration cost and rollback. For runtime
changes, include replay correctness, database compatibility, reconnect,
observability and reliability under representative load.
