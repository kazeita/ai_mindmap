# Art bible

**The look in one sentence:** a moonlit woodblock print pulled with too much ink, where the air is pale with falling blossom and the wolves are the places the printer left out.

Every number is in `art.js`.

## The rule under everything

**The air is the light.** Night games go black and lose their monsters. Ours is mid-toned: a haze of moon and petals. Against it, petals are the lightest thing and wolves the darkest, so both read at once and one image carries beauty and dread.

Values, light to dark: flame and moon, petals, blossom tops, path, air, blossom undersides, ground, trunks, wolves. If two neighbours merge at arm's length on a phone, the picture is wrong.

## Printing

- Hexes are final screen colours. Materials are unlit or custom shaders that pick between two or three flat tones. No PBR, bloom, tone mapping or shadow maps.
- Distance prints in five flat layers of fog (`ART.glsl.fog`). The sky steps the same way.
- Edges are cut, not modelled: broken by notches, never smooth, never faceted. No drawn outlines; silhouettes do that work.

## The colour journey

Each lantern reprints the world over 6 s.

| Beat | Name | Air | Feeling |
| --- | --- | --- | --- |
| 0 | Indigo | `#6d86a4` | cold, clear, lonely |
| 1 | First flame | `#7888a8` | one warm place |
| 2 | Wisteria | `#8783aa` | beautiful, therefore suspicious |
| 3 | Iron | `#6c8a88` | the dread peak: moon covered, thickest petals, shortest sight |
| 4 | Plum | `#a56a83` | heavy, close |
| 5 | Ember | `#bd8276` | all lit; the gate turns vermilion |
| End | Dawn | `#f3e1cf` | values turn over: pale air, petals at last fully pink |

The moon is an oversized flat disc above the gate, sinking a little with each lantern until it sits in the opening. It is the compass.

## Trees and ground

Old cherries: leaning, bent, black, with short level bark marks. Canopies are three to five flat **cloud shelves** with ragged edges and real sky between them, pale on top, dusky violet beneath. Never balls, never cones. One weeping tree hangs over each lantern as a curtain.

The path is a bright drift of petals; the ground beside it is dark. **Wolf routes are thin dark threads through the carpet**, where petals won't lie. Behind stand three flat mountain ridges.

## Petals

One notched petal with a light face and a pink back, tumbling so it blinks between them. Never smaller than 2.2 px, or the field dissolves and the wolves with it. In a howl they stretch along the wind and all stream one way for its length. Passing a flame, they turn gold.

## The wolf

Not a dog: legs too long (60% of height), chest deep but blade-thin, neck and head one wedge carried **below** the shoulders, ears laid back, tail hanging dead. The stride is slightly too slow for the ground it covers. When still, nothing moves at all. No teeth, tongue, fur detail, rim light or snarl.

- **40 m:** a hole. Flat near-black, no eyes; petals bend round it, leaving clear air at its edge.
- **15 m:** a torn outline and two level slits that never blink. They hold no light of their own: moon-cold at first, warming with each flame you light.
- **3 m:** the body is a window onto a deeper night, its faint stars fixed to the screen while it walks.
- **Ending:** petals settle on them from the spine down, until wolves are made of blossom.

## Lanterns

Squat mossy stone, 1.9 m, unlit window. Lit: pale core, three flat stepped rings, a stepped pool on the ground. The next unlit lantern has a faint circle of settled petals so it can be found. The player's paper lantern hangs low left, and dims with fear.

## The frame

Level wood grain and light paper grain, fixed to the screen. **Fear is ink** soaking in from the edges in a ragged line, with colour draining. **Cloak is blossom** heaping up from the foot of the frame. The centre 60% stays clear. When caught, ink closes, holds, and opens as petals. Title and ending have an unprinted paper margin: play happens inside the print.

On low quality, do grain, ink and drift in one pass or CSS. Reduced motion: no field-of-view change, streaking or torn-edge flicker; ink and drift simply fade.

## HUD

All text is ink `#141a2b` on **opaque** paper `#f1e6d3` (about 14:1), Fraunces, sentence case, square corners, no shadows. Captions: a strip at lower centre, two lines, 36 characters each. Progress: five small lantern marks upper right, outlines that fill. The title is large, left-set and low, with a vermilion seal as the start button. No meters: ink and petals are the meters. Touch controls are 48 px paper-edged rings, clear of the safe areas.

## Sound

Dry and sparse. Petals are a soft hiss that moves with the wind; steps are muffled. **A wolf is a hole in the sound too:** nothing growls; as one nears, the world loses its highs, then its hiss, until you hear your own steps. Each lantern adds one struck-stone note from a five-note scale (D, E♭, G, A, B♭) that keeps humming, so the climb assembles a chord. The howl begins on D and sags by a fourth as the wind turns with it. At dawn wolves and lanterns hold the chord together. No drums, stings, heartbeat or koto clichés.

## Never

Pure black or white. Neon, bloom, lens flare. Purple-to-pink gradient skies. Red eyes. Growls, jump scares, blood. Round fluffy trees. Faceted low-poly shading. Text over the raw scene. Kanji as decoration. Any flash over three a second.

## Acceptance checklist

I judge screenshots at 390×844 and 1440×900, in every beat.

1. In greyscale, path, trunks and wolf all separate from what is behind them.
2. A wolf at 40 m is found within three seconds, as a gap, before any eyes.
3. Nobody calls the wolf a dog.
4. Pink and white blossom shows in the first frame; it says sakura unprompted.
5. A single frame could hang on a wall.
6. Beats 0, 3, 5 and the ending are unmistakable as thumbnails.
7. The next goal is findable without text.
8. Full fear and full cloak both leave the centre playable.
9. Text passes 4.5:1 everywhere and is readable at arm's length.
10. No banding shimmer, popping, visible petal box or sky seam.
