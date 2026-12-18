# Warwrit skills

The `warwrit-*` skills own the project workflow. They are workflows, not a
GDD or a source of authorization; [AGENTS.md](../../AGENTS.md) and the active
contract take precedence.

| Skill              | Use                                                                      |
| ------------------ | ------------------------------------------------------------------------ |
| `warwrit-context`  | Start or resume a slice; resolve source, status or ownership conflicts   |
| `warwrit-domain`   | Implement a bounded game-core change                                     |
| `warwrit-review`   | Invariant review, known defect patterns, general and simplification pass |
| `warwrit-delivery` | Validate, publish, authorized merge, checkpoint and next-task handoff    |
| `warwrit-orca`     | Parallel waves through Orca worktrees, supervised workers, merge order   |
| `warwrit-art`      | Generated raster art: Codex image_gen, region compositing, critic loop   |

## Quests and player text

| Skill                                                       | Use                                                                        |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| [warwrit-contract-design](warwrit-contract-design/SKILL.md) | Define paid work, tactical risk, proof and settlement                      |
| [warwrit-story-design](warwrit-story-design/SKILL.md)       | Plan character decisions, later visits and campaign dependencies           |
| [warwrit-investigation](warwrit-investigation/SKILL.md)     | Design a fair deduction and the order in which evidence becomes available  |
| [warwrit-writer](warwrit-writer/SKILL.md)                   | Draft the requested Russian lines or manuscript from the applicable design |
| [warwrit-quest-editor](warwrit-quest-editor/SKILL.md)       | Read the visible sequence cold and check it against the terms and world    |

Use the relevant entry directly. The [campaign trials](../../docs/work-packages/QUEST-CAMPAIGN-PLAN.md#10-проверка-авторского-процесса)
show how to exercise these skills without changing approved content.

## Renderer, balance and asset diagnosis

| Skill                                                                 | Use                                                                                               |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [babylonjs](babylonjs/SKILL.md)                                       | Existing-scene loading, resource lifetime, readiness and observed rendering failures              |
| [eval-driven-game-development](eval-driven-game-development/SKILL.md) | Assigned balance measurements through the current rules/runner with explicit samples and policies |
| [colyseus](colyseus/SKILL.md)                                         | Realtime adapter/API work and reconnection                                                        |
| [inspect-glb](playcanvas-inspect-glb/SKILL.md)                        | Offline geometry/clip inspection for Babylon asset placement                                      |

The two new skills are pinned, locally adapted instruction entries with retained
licenses and provenance. Load them for their assigned task. Player-facing review
of narrative, quests, UI and combat feedback is routed by `warwrit-review`.

## Character production

Project-local additions, 2026-10-04:

| Skill                                                   | Source and use                                                                                                                                                                                                                                                         |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [blender-image-to-3d](blender-image-to-3d/SKILL.md)     | MIT upstream [blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills/tree/f0ef29385a03de139957e6f700b801cdc00b7e29/skills/blender-image-to-3d), locally scoped for Blender modeling, skinning and GLB export                                      |
| [meshy-3d-generation](meshy-3d-generation/SKILL.md)     | Official Meshy-maintained [meshy-3d-agent](https://github.com/meshy-dev/meshy-3d-agent/tree/644fd7058aec61404dc696a6b57e292021f00d81/skills/meshy-3d-generation), CLI 0.4.0; generation, rigging, animation and downloads within an approved budget                    |
| [mixamo-blender](mixamo-blender/SKILL.md)               | Project-authored Adobe/Blender workflow: one skeleton, compatible FBX actions, baked GLB for Babylon.js                                                                                                                                                                |
| [warwrit-characters-3d](warwrit-characters-3d/SKILL.md) | Project-authored, 2026-10-07: retained, explicitly assigned M1-CHARACTERS-3D workflow — Quaternius parts on the UAL skeleton, approved character tilt, ink material plugin, sockets, Mixamo combat clips, `scripts/optimize-glb.sh` (glTF-Transform) and gate evidence |

The upstream commits are pinned and their MIT licenses are included. Local
integration notes take precedence over upstream example engines and full-phase
checklists. Mixamo has no installed authenticated connector; its skill is not
Adobe-maintained. Skills provide instructions, not applications, accounts,
credits or accepted character assets. Check current tools before production.
See the [combat record](../../docs/wiki/combat.md#3d-production-skills--2026-10-04).

## Generated location refinement

[scene-3d-refinement](scene-3d-refinement/SKILL.md) owns registered environment
captures, cheap texture probes and selective projection recovery. Its scripts and
golden path preserve the whole generated scene and separate tooling checks from
visual/game acceptance.

## Host discovery

Codex discovers `.agents/skills/`. Claude Code discovers `.claude/skills/`, where
each entry is a symlink to the matching directory here; edit only this directory.
Add a symlink when adding a skill.

## History

On 2026-09-27 the pinned getsentry `code-review` and `code-simplifier` skills
(commit `c2f99a5b04b4cd992ec3022d7c2c3e23e938d241`) were installed as optional
helpers. They were removed on 2026-09-29: their Django examples, blanket
test-coverage demand, approval wording and references to a non-existent
CLAUDE.md style guide contradicted project policy, and `code-review` collided
with a built-in Claude Code skill. Their applicable checks now live in
`warwrit-review` (General pass). The originals remain in Git history.
