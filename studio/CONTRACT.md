# Engine contract

Read [BRIEF.md](BRIEF.md) first, then [ART.md](ART.md) and [STORY.md](STORY.md). Plain ES modules and three.js. Models, textures and sound are made in code, with one exception: the heroine, Ten-chan, is a model the client drew (see [Ten-chan](#ten-chan)). The game runs from day one; you replace the insides of your files and keep their edges.

Each engine module exports `createX(ctx)` and returns `{ update(dt, t), resize?(w, h, ratio), dispose?() }`. They run in this order: palette, look, sky, world, road, player, rules, stage, wolves, girl, follow (`camera.js`), petals, trail, garland, river, lake, mirrors, goldfish, sound, post. On a PC they are made one after the other with a pause in between, and a `createX` may be async: call `await ctx.breathe()` after every 100 ms or so of work, or the bar on the title stands still.

**Two versions.** Phones and tablets run `engine/`, a PC runs `engine/pc/`, the graphics engine called SakuraShiny (2.1); `device.js` decides, and `?device=phone` or `?device=pc` in the address overrules it. `engine/pc/` holds only the files that differ (`clouds.js`, `loft.js`, `gates.js` and `drift.js`, the petals that leave the trees, exist only there) and takes the rest from `engine/`. The PC version on High has crashed a phone, so nothing in `engine/` may import from `engine/pc/`, and a change to a file with a namesake in the other folder may be needed twice. Colours always need it: blossom, bark and the glow of the next branch look alike on both.

Metres and seconds, y up. Yaw 0 faces -z; forward is `(-sin yaw, 0, -cos yaw)`. Models face -z. The moon hangs over the city, toward -z.

## Who owns what

| Role | Files |
| --- | --- |
| producer | `index.js`, `palette.js`, `look.js`, `post.js`, `ten.js` (loads her), `studio/*.md` and tools |
| art-director | `art.js`, `ART.md` |
| storyteller | `story.js`, `STORY.md` |
| world-builder | `sky.js`, `clouds.js`, `valley.js`, `lake.js`, `mirrors.js`, `world.js`, `loft.js`, `gates.js`, `blossom.js`, `canopy.js`, `beams.js`, `grove.js`, `props.js`, `ground.js`, `shrine.js`, `house.js` |
| character-artist | `girl.js` and what it needs (`girlMoves.js`, `strata.js`, `wings.js`, …), `goldfish.js` |
| wolf-maker | `wolfModel.js`, `wolves.js`, `wolfBrain.js` |
| game-designer | `tune.js`, `player.js`, `jump.js`, `road.js`, `camera.js`, `overlook.js`, `input.js`, `rules.js`, `SakuraWolves.jsx`, `download.js`, `Hud.jsx`, `sakura.css`, `studio/sim.mjs` |
| petal-and-sound | `petals.js`, `river.js`, `flower.js`, `trail.js`, `garland.js`, `sound.js`, and the opening: `stage.js`, `Novel.jsx`, `novel.css` |

Only edit your own files. If you need something from someone else's, tell the producer in your report. Everyone works in the same folder at the same time: save files that load, and if the page breaks in a file that isn't yours, wait a minute and try again. A new file also goes into `domains.json`.

## Light

One evening for everything: a moon that casts shadows, soft light from the sky and from below, about ninety lanterns, and air. `look.js` builds it and `post.js` finishes the picture (bloom, shafts of moonlight, depth of field, film curve, grade). Never use bare three.js materials for something you can see.

- `ctx.look.solid({ color, map, normalMap, roughness, baked, extra, moon })`: detailed, lit surfaces. `moon` is how much brighter moonlight is than the shade beside it: high out of doors, 1 in the house. `baked: true` (the default) needs geometry in world space that went through `look.bake(geometry)`; use `baked: false` for things that move or are instanced. `extra(shader)` patches the shader further: see `world.js`.
- `ctx.look.anime({ color, shade, map, gloss, glossColor, rim, step, soft, here })`: characters. Two tones with a warm edge between them, a moonlit rim, and an optional band of gloss for hair. Draw the same mesh again with `look.outline(width)` for its line. Skinning, morph targets and shadows work.
- `const here = look.here()`, then `here.update(x, y, z)` once a frame: the lantern and moonlight at that spot. Pass it to `anime`.
- `look.lampAt(x, y, z, out)`, `look.openAt(x, y, z)`: lantern light and open sky at any point.
- `look.dim(x, y, z, reach)`: call it every frame for a wolf; lanterns within reach burn low and come back by themselves. `look.lamp(i)` is lantern i's brightness right now, 0..1; in shaders `uLampLife` holds one texel per lantern, in the order of `grove.lamps`.
- Your own shader: spread `look.uniforms` into its uniforms, start the fragment shader with `look.glsl.pars` and end it with `atmosphere(color, worldPosition)`. `uNoise` is a tile of noise: r soft clouds, g fine grain, b cells, a ridges.
- **Shadows.** The moon's light never changes its direction, so everything that stands still throws its shadow once, at the start: `world.js` hands trees, blossom and buildings to `look.canopy`. A mesh of yours that stands still only needs `castShadow = true` before that. Only Ten-chan and the wolves go into the shadow map that is drawn every frame.
- **The 80 layers of blossom** (`canopy.js`) say how much light is left below the crowns. In a shader, add `look.canopy.glsl` or `look.glsl.pars`: `moonLeft(p)` moonlight, soft; `skyLeft(p)` light from the whole sky; `printed(p)` the sharp shadow; `moonThrough(p)` all of the moon's shadow together, in colour; `lampsAt(p)` the nearest lanterns, direction and strength. In JavaScript: `look.canopy.openAt(x, y, z)`.
- **The 80 slices of Ten-chan** (`strata.js`): `girl.cut()` cuts her up once a frame, before the lake and the picture are drawn. Each slice is one bit that says whether a part of her is there; her materials count them on the way to the moon. A small blurred copy of the slices, made right after, gives the soft shade between parts of her that are close: `deep(p)`, `crowd(p)`, `openTo(p, n)`. Read soft shade from the copy, never from single bits, or her skin gets stripes. Mid and high only.
- **Light on Ten-chan alone:** `look.uniforms.uHers` is how much she takes of the moon's light, of the sky's, and whether that light comes from the moon (1) or a lamp (0). `uFlower` is a light from open flowers: a place and a strength. `look.update` sets both back every frame, so whoever wants something else sets them again after it, as `stage.js` and `trail.js` do. `post.edge` is the strength of the bright line around her.
- `beadPoints()` in `look.js` is the only outline of the stone, the gap in the moon and every icon.

Work in linear light. three.js converts hex colours by itself; don't tone map or convert at the end of a shader. Anything brighter than about 1.2 glows. The picture buffer doesn't clamp, so **keep opacity between 0 and 1 and colours above 0** or the frame burns.

## Ten-chan

`models/Ten-chan.vrm` is the original (VRM 1.0, 50k triangles, 17 materials). It is never edited. `node studio/pack.mjs` makes `models/Ten-chan.web.vrm` from it, the small copy the game loads: same shapes and colours, fewer materials and textures. When the client changes her, run it again.

`ten.js` loads the small copy and gives her the materials from `look.js`: `loadTen(ctx)` returns a promise of `{ group, bone(name), face(name, weight), springs, update(dt), … }`, described at the top of the file. She faces -z like everything else.

- Bones have the VRM names (`hips, spine, chest, upperChest, neck, head, leftShoulder, leftUpperArm, leftLowerArm, leftHand, leftUpperLeg, leftLowerLeg, leftFoot, leftToes`, fingers, and the same for `right`). `bone(name)` is three-vrm's normalized bone: in the rest pose (arms straight out to the sides) no bone is turned.
- Sizes in metres: 1.61 tall with hair. Hips 0.91, neck 1.31, head bone 1.39, eyes about 1.45; hip joint 0.077 to the side at 0.87, knee 0.515, ankle 0.10; shoulder 0.109 to the side at 1.27, upper arm 0.22, forearm 0.21.
- Hair, skirt, sleeves, wings and tail swing by themselves (spring bones).
- Expressions: `happy angry sad relaxed surprised`, the mouth `aa ih ou ee oh`, `blink blinkLeft blinkRight`.
- The game waits for her: `game.ready`.

## The road of mirrors

A caught moon brings up twelve mirrors on the lake, from her tree to another garden, which is what the client calls the grass round a tree. From the last one she jumps onto that grass and is on foot: the road never ends in a tree. All numbers are in `TUNE.road`.

- **Where it goes.** `road.js` finds the roads from a tree (`roadsFrom`, `pickRoad`): every gap in reach of her normal jump, mirror 1 in reach of the treetop and of her lower branches, clear of trunks, rocks and islands, and all of it to be seen from one place. Of these it takes one to a tree that still counts, or as near to such a tree as it can: following the roads from the tree she starts beside brings a dozen fresh ones in a row. The search is a generator that runs a few steps at a time while she stands at the treetop. `road.test.js` checks the roads from all twenty trees.
- **When.** `mirrorAt(i, n, t, beat, out)` is the whole rhythm of mirror `i`: up, shimmer (`warn`), under (`down`), up again. The first and the last never go under. `beat` is the time from one mirror to the next, and gets a little shorter with every moon. `ready` means that a jump which starts now still lands; only then does the next mirror glow, so **a glowing mirror is always safe**. The second one glows only while it also stays up long enough to go on from it (`start`): on the first she can wait, so nobody falls in with the first step.
- **On foot.** The rim of every mirror holds her, so nobody leaves one by accident. Only at the two ends she can: from the first back toward her tree, where the lake is shallow, and on the last a push toward the garden makes her hop onto the grass, as the jump button does.
- **Falling.** Modes `sink`, then `ride`: the goldfish takes her back to mirror 1 in about two seconds, along `planRide`. Input is off until she stands. She keeps the moon and everything else, as often as she falls. In the air a press counts only while the mirror after that is lit, or a quick double tap would drown her.
- **Wolves stay away** while the camera shows the road, on all of it, and in the garden at its end for as long as she is on foot there. So she can try again and walk about as long as she likes, and the road is the safe way to the next tree. The head start a moon gives her (`TUNE.rest`) begins when she goes up a tree.
- **Who draws it.** `mirrors.js` the glass, its rim, the ripples, the light that rises from the next mirror and the ring of light in the garden. The glass shows `lake.mirror`, the picture the lake draws anyway, so there is no second reflection. `goldfish.js` the fish, the splash and the spray. Together they add about 9k triangles and 3 draw calls on mid, and 11k and 3 more during a ride.
- **The camera** shows the whole road once, from a place behind and above the treetop (`over` in `camera.js`, looked for with `overlook.js`), then goes back to her. Blossom, trunks and branches in front of a mirror count fully against a place, most of all for the last mirror; the river of petals, which only dims what is behind it, counts a little. While `view.road` is true, a jump without a direction goes to mirror 1.

## ctx

- `THREE, renderer, scene, camera, canvas, events, quality ('low'|'mid'|'high'), coarse (touch device), reducedMotion, debug`
- `art` (art.js), `story` (story.js), `rng()` seeded: use it for layout, never `Math.random`.
- `palette.color.*` live `THREE.Color` objects and `palette.num.*` live numbers, named as in `ART.beats`. **Take colours by reference** (`{ value: palette.color.mist }`) and the world changes by itself, all at once, when a moon is caught. Constants for one thing (wood, wolf, necklace) are in `ctx.art`.
- `shared.uTime, uGirl (vec3), uMoonDir (vec3), uWind (vec4: direction xyz, strength w)`: uniform objects for any shader. petal-and-sound writes `uWind`.
- `grove`: see below. `view {yaw, pitch}`: where the player is looking. `input {move{x,y}, look{x,y}, jump, leap, tap}`: `jump`, `leap` and `tap` (a click or tap on the picture) are true for one frame.
- every module by name: `ctx.world`, `ctx.petals`, `ctx.girl`, `ctx.wolves`, `ctx.stage`, `ctx.post`.

## ctx.state

- `phase`: `title`, `story` (the opening), `play`, `stolen`. Only `rules.js` changes it.
- `girl {x,y,z (feet), yaw, mode, branch, tree, t, speed, air, leap, necklace}`. `mode` is `ground`, `branch`, `air`, `top`, `mirror`, `sink` or `ride`; `t` is 0..1 along the branch; `air` is 0..1 through a jump; `leap` is true during the leap to a treetop; `necklace` is false once stolen.
- `girl.branches`: branches landed on since the last treetop. After `TUNE.leap.auto` of them the next jump is a leap by itself (`auto` in the `jump` event), if the stone is full and a treetop that still counts is in reach. A jump onto a mirror stays one, and so does every jump while a wolf lines up or dives.
- also on `girl`, from the game designer: `chain` 0..1 (speed built up by jumping on without stopping), `glow` 0..1 (light in the stone: every landing adds some, at 1 she can leap to a treetop, and the leap uses it up), `safe` (seconds nothing can catch her), `flip` (a second jump in mid-air), `vy` (vertical speed). `speed` is horizontal, in the air too.
- `pace`: 1, or less for a moment of slow motion after a narrow dodge.
- `girl.mirror`: the mirror she is on or came from, else -1.
- `aim {branch, mirror, t, x, y, z}`: where the next jump lands; `branch` and `mirror` are -1 when it is neither. `mirror` 12 is the garden at the end of the road.
- `road {on, age, beat, from, to, side, garden {x,y,z}, mirrors [{x,y,z,down,warn,holds,ready,since,end}], spots}`: `on` from the catch until the next one, `age` seconds since the mirrors came up (below 0: not yet). `spots` are the places a jump can aim at, the garden last.
- `wolves [{id,x,y,z,yaw,pitch,roll,speed,mode,time,charge,size,necklace}]`. Modes: `roam, chase, aim, dive, recover, howl, carry`. `charge` is 0..1 during the warning before a dive. A howling wolf stops on its side of the ring, seen from the camera never in front of the missing piece (`wolves.test.js`).
- `moons`, `best`, `record`, `watch` 1 while she can catch the moon, `ring {on, size, show, hit, match, tries}` the circle that closes in on it (size 1 fits), `rest` seconds the wolves still hold back, `watched` set of tree ids.

## grove

`trees [{id,x,y,z,height,r,lean,crown{x,y,z},branches[ids]}]`, `branches [{id,tree,length,a,b,ra,rb}]` (a at the trunk, b at the tip), `lamps [{x,y,z,top,branch,power}]`, `bushes [{x,z,r}]` (filled in by `ground.js`), `heightAt(x,z)`, `collide(p, r)`, `radius`, `spawn`. The surface of the lake is height 0 and she walks on it: `heightAt` is never below 0, `bedAt(x, z)` goes on down to the bed. `islands` and `islets` are the land, `house` and `blocks` Grandma's house and big props. `AXIS` is the line on which she starts, with the great gate and the moon straight ahead. `axisAt(tree, y)` gives the middle of the bending trunk. Branches arch and wind, so always use `pointOn(branch, t)` for a place on one, never a straight line from a to b. No crown hides the moon from any treetop. `grove.test.js` proves that every branch can be reached. What you draw must match: feet are never more than 8 cm from the wood.

## Between modules

- `world.canopyAt(x,y,z)` 0..1: how deep inside blossom a point is. `world.puffs [{x,y,z,r}]`: every clump of it. `world.cardMesh(cards, middle)` turns a list of blossom cards into a mesh, see `blossom.js`.
- `petals.burst(x, y, z, strength, dx, dy, dz)`: throws petals. Anyone may call it.
- `petals.spiral(x, y, z, t, dt)`: two ribbons of petals that wind upward, for the title.
- `trail.wave(x, z, reach, n)`: `n` flowers open on the water, from the middle outward. `garland.js` holds the buds along the branches; "land" opens those she lands on, "reset" closes all of them. Both use the one flower in `flower.js`.
- `river.js` is the stream of petals from the old tree to the moon. It pours on "moon" and steps back while the circle closes. `river.course.at(u, out)` is a point on it, `u` from 0 to 1.
- `loft.js` draws a skin over cross-sections along a curve: `skin(line, sides, options)`, then `done()` gives the geometry and its light version. Every trunk, root, bough, gate and stone lantern is made with it.
- `petals.pull(x, y, z, strength)`: call it every frame while a wolf gathers itself; petals nearby stream toward the point.
- `lake.push [vec3(x, z, reach)]`: floating lanterns stay that far away, one entry for every mirror and the last for the goldfish. `lake.mirror`: uniforms for anything that shows the reflection.
- `lake.ring(x, z, power)`: a ring on the water. The lake draws the world a second time from below its surface (`lake.reflect()`, before `post.render()`). **Layers:** what is on layer 0 is mirrored, what is on layer 1 only the real camera sees; put small and many things on layer 1. `shared.mirrored` is true during that pass.
- `post.freeze(x, y, z)`: keeps the picture on screen, and a wave of light from there wipes it away; `palette.js` calls it on "moon" and then changes the night at once. `shared.uWave` is the wave's middle and how far it has come (below 0: none).
- `world.frame(by)`: the two boughs in the corners of the title, null hides them.
- `post.focus(distance, amount)`: depth of field. `post.flash`, `post.fade`: 0..1.
- `sky.gap.value`: 1 while the moon has its gap, 0 when it is whole. `sky.face`, `sky.bead`: the textures of the moon's face and of the missing piece, used again for the moon in the last mirror.
- `girl.act({ pose, left, right, look, face, talk, tilt, bare, hold, glow } | null)`: the stage moves her like an actor; null gives her back to the player. What each one means is written above `act` in `girl.js`. `girl.necklace` (`necklace.js`) makes the stone and the cord.
- `wings.js`: the wings she gets with her third moon (`TUNE.wings`) and keeps until "reset". Both versions use it: 92 feathers in one draw call, placed in JavaScript every frame. They only show; jumps stay the same.
- `wolves.act(index, { x, y, z, yaw, pitch, mode, mood } | null)`: one wolf as an actor in the opening. Moods from `STORY.cast.wolf.moods`.
- `stage.set(i)`: box `i` of the opening is on screen. `stage.shot(camera, dt)` places the camera during `title` and `story`, and returns true if it did. During `story` the stage moves `state.girl` and the wolves; "reset" puts everything back.
- `sound.js` starts with the first click on Start and follows the run by itself; `sound.mute(boolean)` and `sound.muted` are the player's choice (`sakura.sound` in localStorage). The song is `theme.mp3`; `LOOP` in `sound.js` says which part goes round, so a new song needs new numbers there. Without sound it is never downloaded. One-off sounds are made in code, in the song's own key: the caught moon, the mirrors coming up, a note for every mirror that rises with each one, the splash, the bubbles, the chord in the garden.
- `download.js` brings the two large files, Ten-chan's model and the song: `grab(name)` starts a download or joins the running one. The page asks for both at once, and the bar on the title shows the MB that have arrived. Their sizes are measured at build time (`__SIZES__` in `vite.config.js`), because a server doesn't always say them.

## Events

`story`, `begin`, `title` (asked for by the page); `reset`, `phase`(name), `jump`({leap,auto,flip,chain,x,y,z}), `land`({mode,mirror,garden,hit,x,y,z}; `garden` is true at the end of a road), `moon`({count,tree,perfect}), `road`(the road: its mirrors come up), `fall`({mirror,x,z,hit}), `ride`(the way back), `miss`({kind,tries}), `warn`({wolf}), `stolen`({wolf}), `glow`({step,of,full}), `peak`(boolean: the leap to a treetop can be made now, or no longer), `rises`(boolean: the next jump is such a leap, or no longer), `notyet`() (the leap was asked for too early), `dodge`({wolf,close}), `detail`(0.5 to 1: the device is slow, draw that share of your instances). Add your own and tell the producer.

## Graphics level and version

The player picks Low, Medium or High on the title and the end card (`sakura.graphics` in localStorage). Another level makes the whole world again. Without a pick, `index.js` guesses from the graphics card and may go down by itself (`sakura.auto`); it never goes below what the player picked. `?quality=` wins over both. `?fps` or the F key shows how many pictures a second there are and how big they are drawn. The title shows when the site was built (`__BUILT__` in `vite.config.js`), so that nobody tests an old version by mistake.

## Budgets

| | low (phones) | mid (most laptops) | high |
| --- | --- | --- | --- |
| draw calls | 90 | 170 | 240 |
| triangles | 160k | 450k | 900k |
| shadows, depth of field | no | yes | yes |

These are for the whole game: `shot.mjs` prints both. The lake draws the world a second time, so on a branch low has about 280k triangles and 105 draw calls, mid 550k and 156, high 770k and 157, up to 1,020k when the whole forest is in view: over on low and mid. With the open flowers and the stream of petals, at the start of a run: low 360k and 128, mid 780k and 192, high 1,200k and 189. In the software renderer that costs 1 to 7% more time a frame than before them. The PC version, with lofted trees and gates, on a branch: mid 850k and 158, high 1,960k and 193, still over the limit, so new geometry has to replace old. Building its sky and world takes about 1.9 s on mid and 2.5 s on high in this container. Instancing, merged geometry and motion in the vertex shader. Nothing allocates per frame. Building the world must stay under about two seconds on a laptop. Textures up to 1024 (512 on low), and only a few.

## Rules

- `reducedMotion`: no camera shake, no bob, no field-of-view kicks, no flashes.
- Nothing flashes more than three times a second. No blood, no wounds.
- The game can be paused at any moment (tab switch). Use `dt` and `t`, never timers or the clock.
- The page sits under the site's tab bar and can be unmounted: remove your listeners in `dispose`.
- Comments are short and plain and say why, not what. No marketing words in code.

## Tools

- The dev server runs on port 3000 (`npm run dev`). `node studio/shot.mjs out.png --js "…"` takes a picture. In the page `g` is the game, `s` the state, `c` the ctx: `g.step(seconds)`, `g.perch(branchId, t)`, `g.perch(-1, 0, treeId)` for a treetop, `g.begin()`, `g.story()`. `c.palette.set(3, true)` jumps to a mood. For a close look, move the camera yourself after `g.step`: `c.camera.position.set(…); c.camera.lookAt(…)`.
- This machine has four cores and no graphics card, so pictures are slow and shared: one at a time, `--size 960x540`, and `--quality high` only for a last look. Speed can't be measured here; count draw calls, triangles and texture reads.
- `node studio/sim.mjs` plays hundreds of runs without drawing. `npm test`.
