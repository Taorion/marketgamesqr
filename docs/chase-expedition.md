# Public chase rooms: expedition layout 5

New clients request revision 5; older clients retain revisions 2–4 and cannot join incompatible rooms. Server collision, prison cells and renderer share the new twenty staggered layouts. The independent native edition adds ten deterministic mission variants per world (200 campaign maps).

The renderer includes the painted world and player assets listed with hashes in activacion/expedition-art.json, an interactive astrolabe with ally/prison/portal state, and avatar-following camera. Existing running rooms retain their geometry. No schema migration.

Validation: 37 room/rules/elevation/team/UI tests, including all twenty revision-5 rooms, spectator compatibility and rematch. Native checks cover 200 reachable mission layouts and actual packaged rendering.
