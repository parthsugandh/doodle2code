# Step 2: shapes that stay yours

**Why:** a wobbly stroke has to become a clean outline before it can be a button (step 3),
without turning into a template shape.

**Goals:** a Shapes screen showing each stroke beside its smoothed result; a smoothness
slider; a line thickness slider for the Pencil and for finished shapes; a perfect version
(line, circle, oval, square, rectangle, triangle) that you choose per shape, off by default.

**Non-goals:** pressure in smoothed shapes (step 4), putting shapes on the page (step 3),
saving (step 6), shapes made of several strokes (step 4).

**Done when:** 20 shapes drawn on an iPad keep their character.

## How

1. Space the points evenly, so drawing speed does not matter, and average out tiny jitters.
2. Close the shape if its ends nearly meet, trimming any overshoot. A "C" stays open.
3. Find corners. A corner turns the same amount however closely you look; a tight curve
   turns less the closer you look. That tells the end of an oval from a corner.
4. Fit curves between corners with fit-curve. The slider sets the allowed error, relative
   to the shape's size.

**Perfect** fits each candidate shape and keeps the closest one, or none if all fit badly.

## Approaches

- **Corners first, then fit-curve (picked).** Stars and boxes stay crisp.
- **fit-curve alone.** Rounds corners off and bulges straight sides.
- **Averaging nearby points.** Simple, but shrinks shapes and softens corners.

simplify-js, from the original plan, is not used. It keeps some of the drawn points and
drops the rest, so the ones it keeps still carry the wobble. Averaging removes it.

## Changed on 28 December, after trying it on the iPad

- The Shapes screen is gone. Shapes are a tool on the drawing page.
- A shape can take several strokes. Strokes with the shape tool join when their ends are near
  each other, until the outline is closed. There is no "done" button and no timer.
- Perfect is on when a shape is first drawn, as in GoodNotes. "My shape" is one tap away.
- Shapes with corners that fit nothing else (stars, arrows) get ruler-straight sides.
