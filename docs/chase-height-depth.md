# Contact height and isometric occlusion

Contact now requires compatible authoritative foot elevations (maximum difference 0.18 units), a valid continuous surface path and matching stored height. Projected sprite overlap does not authorize capture. Same-floor capture and rescue remain valid; cliff edges and different floors reject contact.

The renderer orders overlapping objects using footprint/height dependencies rather than only a front-corner sum. Platform tops participate as foreground surfaces, so a lower actor projected over the terrace is hidden by its floor. Actor nameplates indicate elevated positions. Existing ramp masking is preserved.

Validation: 54 Qori rules, depth, public-room and activation-room checks passed locally; standalone graphics passed 21 existing regressions plus two new floor/portal graphics tests. The floor regression compares actual pixels with and without a lower actor and separately verifies that an actor on top remains visible. Twenty-map geometry and existing room layouts are unchanged.

The independent Windows 0.7.0 edition also adds Historia beside Libre and Multijugador. Its twenty numbered challenges and local progress are narrative scaffolding pending the author's story. Portals are enabled only by the trusted standalone story simulation, with a pair-wide 15-second cooldown and an exit latch. Public-room APIs do not accept a story mode or portal state. The common simulation includes the gated transit rule so the standalone and online engines retain one source.
