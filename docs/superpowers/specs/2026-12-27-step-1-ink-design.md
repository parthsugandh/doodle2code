# Step 1: ink that feels right

**Why:** prove that drawing feels good on a real iPad before building on it.

**Goals:** a scrollable sample page; smooth, pressure-sensitive Pencil ink; fingers
scroll and never draw; ink stays attached to the page; a "Clear ink" button.

**Non-goals:** mouse drawing, scroll momentum, saving, undo, the iframe page (step 3),
stroke cleanup (step 2).

**Failure would be:** a palm leaving a mark or moving the page while the Pencil is down.

## Approaches

- **SVG paths (picked).** Strokes stay shapes, which steps 2 to 4 need. May slow down
  with a lot of ink.
- **Canvas.** Faster with lots of ink, but strokes become pixels. If SVG lags on the
  iPad, move only the stroke in progress to canvas.

## How

- A transparent layer over the page has `touch-action: none` and draws only for
  `pointerType === 'pen'`, reading pressure and `getCoalescedEvents()`.
- perfect-freehand turns the points into an outline, drawn as an SVG path.
- `touch-action: none` also stops Safari's finger scrolling, so a separate piece
  scrolls by hand and ignores touches while the Pencil is down.
- Tests cover the path maths, pen draws, touch does not, and scrolling. Pencil feel and
  palm rejection need a check on a real iPad.
- Hosting: Vercel, connected by the owner. It does not block the build.

## Changed after the first iPad test

Scrolling by hand felt rough. The layer now uses `touch-action: pan-y`, so Safari scrolls
for fingers, with its usual glide. We cancel `touchmove` for the Pencil, and for any touch
during a stroke or up to half a second after it, so a palm does not scroll.

Turning the iPad cut ink off and moved the words under it. The page is now always laid
out 1024 px wide and scaled to fit the screen, with ink stored in page positions.

After a turn, "Clear ink" ignored taps until the page scrolled. We think Safari misplaced
the `position: fixed` button, so now only the page area scrolls and the button sits outside it.
