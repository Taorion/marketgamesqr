# Interior layouts, revision 3

The public chase game now uses the supplied scenery catalogs inside the playable area: twenty layouts combine town blocks, markets, groves, cloisters, ruins, workshops, harbors and farms. Every map has an interior plaza, distributed obstacles, furnished terraces and connected paths. The extra decorative perimeter row has been removed. Original ramps and rescue entrances remain accessible.

`policias-core.js` owns deterministic collision geometry. Server, standalone CPU navigation and renderer read the same map. Existing persisted rooms, and commercial activation rooms, retain revision 2. New public clients advertise revision 3 when creating, listing, joining or watching rooms. Legacy clients are excluded from revision 3 rooms; new clients can render both. Restart preserves the room's revision. No migration, tenant permission or reward contract changes are required.

The 21 PNG catalogs in `activacion/scenery` were supplied by the project owner; the renderer extracts 218 selected pieces at runtime and caches them. `supplied-scenery.json` records source hashes and provenance. The original files are preserved unchanged.

Validation on Windows / Node 22:

- Independent game: 100 unit checks, 21 graphics checks, 10 PostgreSQL/WebSocket integration checks passed with no skips.
- Qori release: 51 relevant unit/UI checks, 10 public-room integration checks, 21 activation-room integration checks passed. Integration tests use isolated localhost databases only.
- All twenty walkable half-unit grids are connected; platform centers, prison entrance and spawn positions remain accessible. Tests cover collisions, rescue, recapture and victory; old layout hashes remain identical.
- The 0.6.0 Windows package was hash-verified including both modes, all 21 catalogs and 53 audio files. Native app launch, preparation, countdown and running individual game were observed.

The generated previews are actual Canvas renders, not screenshots of the native program. Human balance sessions across all twenty maps and performance measurements on other devices remain pending. Production deployment evidence is recorded separately after release.
