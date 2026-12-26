# Duo fold animation

The iPhone Duo unfold effect, recreated in one shader: frosted glass, and a crease that really curves. It runs in the browser, with no library and no 3D model.

Made by [Aubin Djou](https://acelest.dev), co-developed with [Claude](https://claude.com/claude-code).

![A foldable phone opens, its icons come into focus, it changes look, then closes](media/fold.gif)

## Try it

```bash
npx serve .
```

Open the address it prints. Drag the phone and it folds under your finger. Tap it to open or close it. The buttons replay the story, change the look of the icons, and switch to night.

## Use it with your own screens

You need two pictures: the closed screen (466 × 678) and the open one (951 × 669), at any resolution with those proportions.

```html
<canvas id="phone" width="1100" height="860"></canvas>
<script src="fold.js"></script>
<script>
  createFold(document.querySelector('#phone'), { closed: 'closed.jpg', open: 'open.jpg' }).then((fold) => {
    // hinge angle, angle used by the blur, canvas pixels per point of the drawn phone
    fold.draw(120, 120, 1, { closed: 'closed', open: 'open' });
  });
</script>
```

Call `draw` on every frame with a new angle: 0 is closed, 180 is open.

| Option | What it does |
| --- | --- |
| `night` | Darker metal and darker frost |
| `fog` | From 0 to 1, frosts the whole glass. Use it to hide a change of picture |
| `yaw`, `pitch` | Turns the phone, in degrees |

## Why it looks real

1. **The picture does not fold.** It stays flat behind the glass, and the glass moves in front of it. That is why the icons near the hinge stay sharp while the far edge blurs.
2. **The blur arrives late.** It follows the hinge through a spring with no bounce (13 rad/s), so the icons come into focus just after the hand stops.
3. **There is no line in the middle.** The crease is an arc, tangent to both halves. The light turns over about 45 points on each side.
4. **Nothing crosses the fold.** Widgets sit on the left half, icons on the right one. A single widget across the hinge breaks the illusion.
5. **The light drops towards the edge,** and the closed screen reflects the room once it is off.

Every setting is in `pose()`, at the end of [fold.js](fold.js).

## React Native, Flutter, Android

[fold.sksl](fold.sksl) is the same shader for Skia. It takes five copies of each screen: sharp, then blurred by 3, 9, 26 and 62 points, because Skia cannot pick a mip level inside a shader. The uniforms come from `pose(angle)`.

`node tools/sksl.cjs > fold.sksl` builds it again from `fold.js`.

## Change the demo screens

The two screens are drawn by [tools/textures.mjs](tools/textures.mjs), which also explains how to use your own icons.

## Thanks

When the iPhone Duo came out, everyone wanted to recreate its unfold effect, and many people shared how they did it. This is one more version, free, so that anyone can use it. It exists because of them:

- **[Mac Duo](https://github.com/sumimakito/Mac-Duo)** by Makito (Apache 2.0). The idea behind this one: the picture stays flat behind the glass.
- **[Why the iPhone Duo fold animation works](https://empirical.health/blog/why-iphone-duo-fold-animation-works)** by Empirical Health. The best explanation of the effect.
- **[DuoLikeAnimation](https://github.com/elijah-semyonov/DuoLikeAnimation)** by Elijah Semyonov (MIT). The same illusion on a normal iPhone, when you tilt it.
- **[Duo Fold Live](https://github.com/joeconsorti/duo-fold-live)** (MIT). The effect on a real Galaxy Z Fold, following its hinge.
- **[duo_motion](https://github.com/bhx20/duo_motion)** (Apache 2.0) for Flutter, and **[DuoKit](https://github.com/arjunkshah12345-hash/duokit)** (MIT) for SwiftUI and the web.

Made one too? Open an issue and I will add it.

## Licence

- The code is under the [MIT licence](LICENSE).
- The drawn icons in `tools/icons` are from [Lucide](https://lucide.dev) (ISC licence).
- **The app icons in `textures` and `media` belong to Apple** and are not covered by the MIT licence. They are here to show the effect: use your own screens in your project.

This is an independent project, not affiliated with Apple. iPhone is a trademark of Apple Inc.
