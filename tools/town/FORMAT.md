# assets/town/ format (written by tools/town/pack.mjs, read by js/town.js)

Pipeline: `bake.py` (Blender) `prep`, `albedo`, then one run per light layer, then `node tools/town/pack.mjs <module>`.
`sh work/bake_all.sh <module>` runs the six layers. Intermediate files live in `work/bake/<module>/`.

## town.json
- `verts`, `indices`, `ranges`: `near`, `far`, `emit`, `glass` as `[firstIndex, indexCount]`.
- `quant[0]` for the `near` range, `quant[1]` for all others: position = `o + s * unorm16`, metres, Z up.
- `sway`: metres represented by a full sway value.
- `layers[]`: `moon lamps shop sign street dawn`; light = `texel^2 * atlas` (or `* road`). The scales include an exposure gain that
  brings each layer to the `TARGET` in pack.mjs, so changing lamp energies in Blender does not change the overall exposure.
- `files.d` and `files.m`: desktop and phone sets, each `albedo[1]`, `atlas[6]`, `road[6]` (layer order as above).
- `sign`: centre `c`, width `w`, height `h`, facing -Y. `lights`: `[x, y, z, ord]` per `lamps`, `goose`, `pend`, `signal`.
- `cams.wide[k]`, `cams.tall[k]`: `px py pz  lx ly lz  vfov` for k0..k4. `road`: x0 y0 x1 y1 of the ROAD texture.

## town.bin
gzip, read with `DecompressionStream` (Safari 16.4+). Eight uint16 streams of `verts` values, then the indices.
Every stream is delta coded, zigzagged and split into byte planes: all low bytes, then all high bytes (indices: three planes).

| stream | content |
|---|---|
| 0 1 2 | position x y z, unorm16 in the group's box |
| 3 | sway weight |
| 4 5 | uv, unorm16, v down (row 0 is the top of the image). EMIT and GLASS: 0..1 over the object, v up |
| 6 | octahedral normal, two int8 |
| 7 | low byte kind, high byte `ord` (0..255) |

Kinds: EMIT 0 lamps, 1 pend, 2 goose, 3 neon, 4 street, 5 signal, 6 beacon, 7 phone. GLASS 0 shop, 1 up, 2 neigh. STATIC 0.

## Textures (WebP)
Albedo is sRGB. Light maps are gray, `stored = sqrt(light / scale)`, light = irradiance / pi, so `colour = albedo * light`.
Gaps between islands are filled with their neighbours' colour, so mipmaps and compression stay clean.

## Scene properties the baker understands (all optional except `imp`, `emit`, `pane`)
- `imp` on STATIC: texel importance. Surfaces further than 14 m from every camera, or seen only in the wet road, get less by themselves.
- `sway`: `'wire'` (moves most in the middle) or `'hang'` (moves more the lower it is; `pivot` = height it hangs from).
  Loose parts longer than 5 m and thinner than about 4 cm get `wire` automatically. A hanging signal needs `hang` and the same `pivot` on its STATIC body and
  its EMIT lens, otherwise the two drift apart.
- `ord` 0..1 on EMIT: when it switches on inside its group.
- Object, Generated and Object Info inputs of procedural materials survive the join.
- Faces no camera on the path can see are left out of the atlas, but still cast shadows and bounce light.
