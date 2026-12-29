<img src="src/assets/logo.svg" alt="Doodle2Code logo" width="360">

# Doodle2Code

A website that makes websites. Draw with Apple Pencil, and everything you draw becomes part of a real website: buttons, icons, sections, links, pages, motion and effects. It keeps the shapes you drew, as real HTML, CSS and SVG.

Start from scratch or open a website you already have, then publish it. (Opening your own and publishing are still to be built.)

Live site: https://www.doodle2code.app

## Where this is going

1. **Now: the front end.** Everything a visitor sees and touches is drawn: the creative part.
2. **Later: the back end.** The parts nobody sees, such as saving form messages, accounts and payments. This needs no
   drawing, so it should be simple choices on the things you drew, for example "send this form to my email".
3. **Later: an app** as well as this website.

## The problem

Website tools and AI builders turn every element into a template shape. An oval button becomes a pill, and a hand-drawn icon becomes a PNG or a stock icon. Doodle2Code keeps your exact stroke and only smooths it.

The angle is "draw to finish what AI made": open a single-file page made by any AI tool and draw over it to add buttons, icons and a logo. Words are bad at that last stretch; one Pencil stroke is not.

Who it's for first: artists, illustrators and small creative brands who want a site that looks hand-made.

## v1 scope

Version 1 is a web app for iPad Safari. It proves one loop: draw an element, see it live on the page, change its color, export clean code.

| In v1 | Detail |
| --- | --- |
| Draw over a live page | You draw straight on the page. The Pencil draws; a finger scrolls, taps and moves things. |
| Things, not ink | A drawing becomes a button, icon or box. The app guesses which, and you can change it. Logos come later. |
| One pencil | Draw in one stroke or several; strokes that meet join up. Then pick a line style: sketch, smooth (with a slider) or perfect. |
| Floating tools | Pencil, eraser, thickness, colors, undo and redo. Drag them to any side, or to a corner to shrink them to a circle. |
| Without a Pencil | Phones and laptops get words, pictures and ready-made shapes (square, rectangle, rounded, circle) instead of drawing tools. Each shape can be a button. A switch in the tools, or touching with a Pencil, turns drawing on. |
| Looks | Flat, glass, soft, puffy, metal or neon, previewed on your own drawing. |
| Motion | Wobble, bounce, float, draw itself again, turn around in 3D, or lean towards the finger. |
| Links | Pull an arrow out of a button and drop it on a small picture of a slide, or type a web address. |
| Circle to link | Circle anything, also what was already there such as a logo. It says whether that is linked, and links it to a page or to the web. |
| Pictures and words | Add your own photos and text, in one of 24 fonts or a font file of your own, in any color and size, with bold, italic, underline, strikethrough and alignment. Tap the sample's words or pictures to replace them with yours. |
| Shapes in 3D | Shapes > 3D has a bar, a pill, a cube, a ball, a ring, a cylinder, a cone and a pyramid. Turn one by its round arrow, pick its color and surface (shiny, matte, soft, glass, metal, glow), let it turn or follow the visitor, or make it a button with words and a link. Three.js draws them, and is only downloaded for a website that has one. |
| Drawings in 3D | The 3D button gives one drawing real sides: a circle becomes a ball, a square a cube, a triangle a pyramid, and anything else keeps its own outline and gets thickness. Pick another solid, set the thickness, look at any of its six sides or turn it freely. Flat brings your drawing back. |
| Words around 3D | The words of anything in 3D can bend with its surface: once, all the way around, or all over it. Choose their size, height, font and color. When it turns, they turn with it. |
| Your slides, floating | Drag the row of slides by its grip to any side of the screen. At the left or right it stands upright. Above 100% there is no room for it there, so it waits at the top. On a phone held upright it is one small button that grows into the row when you tap it. Templates and colors are in it too, under Design. |
| Quiet controls | With a mouse, or an iPad that notices the Pencil above the screen, the arrows, zoom and "Pull for more room" only show when you are near them. Everywhere else they stay in sight, and a switch keeps them there. |
| Slides | You make a website slide by slide, up to 24. Joined slides become one long page, or a slide starts a new web page. Slides can be pulled taller, copied and moved. |
| See website | Joins the slides and shows the website as a visitor would use it, at any moment. The page buttons at the top can be hidden. |
| Share | A link that opens your latest version for anyone, without logging in. They can look and tap, not change it. You can turn it off, and the same link comes back when you turn it on again. |
| Buttons that answer | Everything a visitor can press gets a deeper shade under the pointer and while pressed. For a button you can choose both colors, and how it moves. |
| Real buttons | A real link or button with your drawn outline behind a typed label, so it stays clickable and readable. |
| Vector icons and logos | Inline SVG, crisp at any size, colored through CSS instead of baked into a picture. |
| Shared palette | Every color you use becomes a CSS variable. Recolor once and every element using it changes. |
| Suggested scheme | Proposes matching colors from the ones you've used, with a contrast check for text. |
| Edit basics | Select, move, resize, delete, undo and redo, and a simple layer list. |
| Save and export | Autosave on the device (built), download a ZIP with `index.html` and `styles.css`, or copy the code. |
| A welcome | After logging in, the home page welcomes you by name when Google told us. It leaves by itself. |
| Websites and account | Behind the circle with your letter are two sections. Opening one closes the other, and Back closes both. |
| Start from scratch | Begin with a template or an empty website instead of the sample one, behind the circle with your letter. |
| Your own colors | One, two or three colors of your own, or a ready-made mix, for every slide with a template. The words on them always stay easy to read. |
| Your own template | Bring a design from PowerPoint, Canva, Figma or anywhere else as a PowerPoint, a PDF or a picture. Every page or slide in it becomes a slide, and its words become real text that you can change, in the closest font there is. Words in a picture or a scan cannot be changed. Charts in a PowerPoint do not come along, but they do in a PDF of it. The file is opened on your own device and goes nowhere. |
| Zoom | Pull an arrow on a corner of your slide, or use minus and plus under it, to work on it smaller or bigger, from 50% to 120%. Below 100% you see two slides and below 75% four, as soon as you let go, and you can work on any of them right away. Visitors never notice. |
| Open an existing website | Import a single HTML file, such as an AI-made page, and draw on it. |

The core loop needs no AI: geometry turns strokes into SVG paths, and a small generator writes the HTML and CSS. That keeps it fast, free to run and predictable.

## Stack

| Part | Choice |
| --- | --- |
| App | Vite, React, TypeScript |
| State and undo | Zustand with a simple command stack |
| Ink | perfect-freehand (real Pencil pressure) |
| Cleanup | Our own: even spacing, light averaging and corner finding |
| Curve fitting | fit-curve (Schneider's algorithm; its error setting is the smoothness slider) |
| Color | culori (OKLCH palette suggestions and contrast checks) |
| Save and export | idb-keyval and JSZip |
| Hosting | Vercel, Netlify or GitHub Pages |

Pencil input uses Pointer Events with `pointerType === 'pen'` only, reads `pressure`, `altitudeAngle` and `getCoalescedEvents()`, and sets `touch-action: pan-y` on the drawing layer so Safari scrolls for fingers. Touches from the Pencil or a resting palm are cancelled so they never scroll.

## Build steps

This is a part-time project, at about 3 hours a week, so these 8 steps will take longer than 8 weeks. Each step ends with a check on a real iPad.

1. **Ink that feels right:** set up Vite, React and TypeScript, deploy a preview link, and draw with perfect-freehand on a layer over a sample page. Done when drawing feels smooth and a palm never draws.
2. **Shapes that stay yours:** cleanup, closing and curve fitting into SVG paths, plus the smoothness slider, with a test page of raw and smoothed strokes side by side. Done when 20 test shapes keep their character.
3. **Buttons on a live page:** the iframe page, the element picker, drawn buttons with typed labels and links, and select, move, resize, delete and undo. Done when three drawn buttons on a page can be clicked.
4. **Icons, logos and boxes:** stroke grouping, perfect-freehand outlines as inline SVG, a logo element and section backgrounds. Done when a hand-drawn icon stays crisp at 4 times the size.
   **Arrows and gestures** come with this step: draw an arrow from a button to where it should go, on this page
   or another one, and use Pencil gestures on a thing to add effects such as hover. Done when two pages are
   linked by an arrow and one button has a hover effect made with a gesture.
5. **Color and palette:** color picker tied to the palette, CSS variables, recoloring, scheme suggestions and a contrast warning. Done when one palette change recolors every element using it.
6. **Code out and AI-made pages in:** HTML and CSS generator, ZIP export, copy code, autosave, and importing a single HTML file. Done when an exported ZIP looks the same in desktop Chrome as in the app.
7. **Polish and one standout touch:** scribble over an element to delete it, a bug-fixing pass on the iPad, and optional AI alt text. Done when someone new can build a small page unaided.
8. **Demo and first users:** build one real page, record a demo video, and show it to 5 artists or small creative brands. Done when the video is up and their feedback is written down.

If time runs short, cut the AI alt text and the scribble gesture first, never the export.

## Getting started

```bash
npm install
npm run dev
```

`npm run build` makes a production build in `dist/`, and `npm test` runs the tests.

To try it on an iPad, run `npm run dev -- --host` and open the "Network" address it
prints, with the iPad on the same Wi-Fi. Judge smoothness on an `https` link (such as a
Vercel preview) instead: browsers only share the Pencil's extra in-between points
(`getCoalescedEvents()`) on secure pages.

Only a pen draws, so a mouse leaves no ink.

## Status

**Step 1, ink that feels right, is done.** Checked on a real iPad:

- [x] Ink feels smooth and keeps up with the Pencil
- [x] Pressing harder makes a thicker line
- [x] A resting palm never draws and never moves the page
- [x] A finger scrolls, and the ink stays on its spot
- [x] Turning the iPad keeps all the ink, in the right place

**Step 3, buttons on a live page, is built** and tested on an iPad. It includes step 2 (shapes) and parts of
steps 4 and 5 (icons, boxes and color).

- [x] Drawing on the page feels smooth, also in several strokes
- [x] A drawn button can be named, colored, moved, resized and pressed
- [x] The tools shrink to a circle, move between corners and open again
- [x] Every motion runs smoothly
- [x] Turning the iPad keeps everything in place
- [x] An arrow links a button to another slide and to a new page

**Slides that save themselves are built** and tested on an iPad:

- [x] Slides can be added, named, moved, copied, pulled taller and deleted
- [x] See website shows joined slides as one page, and the others as pages of their own
- [x] Closing Safari and coming back brings everything back

Work is saved in the browser, per device and per web address: a preview link and the live site do not share it, and
Safari may clear a site's data if you have not opened it for a week.

**Circle to link is built** and tested on an iPad:

- [x] Circling picks the right thing: a drawing, the logo, a heading and a picture
- [x] Links to a page and to a web address both work in See website
- [x] The page buttons can be hidden, at the top of See website

**Looks and 3D motion are built** and tested on an iPad:

- [x] Every look is sharp in Safari, and scrolling stays smooth with several of them on a slide

**Your own pictures and words are built** and tested on an iPad:

- [x] A photo from the iPad can be added, moved, resized and linked, and is still there after closing Safari
- [x] Words can be added, and the sample's words and pictures can be changed
- [x] Every font shows up in Safari, and the frame fits around the words
- [x] Size, bold, italic, underline, strikethrough and alignment work, also with the iPad keyboard open
- [x] Your own font can be added from Files, as a font or a zip, and is still there after closing Safari
- [x] Both can be deleted: with the bin, with the eraser, or with Remove while you write

**Phones and laptops, without a Pencil, are built** and tested on a real phone, laptop and iPad:

- [x] A phone and a laptop open without drawing tools
- [x] An iPad still opens with them, and drawing feels the same
- [x] Tapping the sample's words and pictures changes them, also with the phone's keyboard open
- [x] Shapes can be added, stretched, colored, linked and turned into buttons
- [x] Everything is easy to touch on a phone

**The home site is built** and tested on an iPad. It is at `/`, and the drawing app is at `/draw/`:

- [x] The opening and every scene move smoothly on the iPad
- [x] Drawing on the mosaic with the Pencil works, and a finger scrolls
- [x] A website that was saved before is still there in `/draw/`

**The drawing page has the look of the home site**, with the shared shapes in `src/mosaic/`. Tested on an iPad:

- [x] Start drawing flows from the home site into the app without a flash
- [x] Drawing is as quick as before, and the desk steps back while you draw
- [x] A new drawing pops, and shows up as a tile on the desk
- [x] The tiles between drawing and See website run smoothly
- [x] The tools are easy to read on top of the mosaic

**Templates are built**, and are waiting for a test on an iPad, a phone and a laptop:

- [ ] An empty slide offers eight layouts, and drawing over them makes them go away
- [ ] A template changes its colors, letters, layout and background, and keeps what you changed yourself
- [ ] A button can be added in twelve styles
- [ ] The names under the icons make it clear what each one does
- [ ] Lifting the Pencil after a long line no longer makes the app wait
- [ ] The guide on the home page is clear to someone who has never designed anything

**Your own colors, the buttons at the top and zoom are live**, and are still waiting for a test on an iPad, a phone and a
laptop:

- [ ] A PDF from Canva becomes slides, and its words can be changed
- [ ] A PowerPoint becomes slides too, and its words can be changed
- [ ] On the home page, every step of the guide opens and closes with its plus
- [ ] One, two or three colors of your own go to every slide with a template, and drawings and photos keep theirs
- [ ] The logo always goes to the home page, and your last change is still there when you come back
- [ ] Pulling a corner of your slide, or tapping minus and plus, zooms without hitches, also with something in 3D on it
- [ ] Logging in shows a welcome once; the circle with your letter has a section for websites and one for your account
- [ ] The circle with your letter opens your websites and your account, and Design opens from the row of slides
- [ ] The row of slides can be dragged to every side, never lies on the tools, and the slide you work on stays in place
- [ ] Tapping the bin and then Delete? removes a website, on an iPad and a phone too
- [ ] Design has every font of the app, and takes your own
- [ ] On a phone held upright your slides are one small button: tapped it grows into the row, and scrolling makes it small again
- [ ] Shapes > 3D: add one, turn it by its round arrow, give it another surface, and make it a button that pushes in
- [ ] Draw something and tap 3D: a circle, a square, a triangle and a shape of your own. Turn it to every side, change its thickness, make it a button, and make it flat again
- [ ] Tap Words on something in 3D: the words go around a ball, a can, a cube and a drawing of your own, and turn along with Motion > Turn
- [ ] A button can have its own color for hover and for pressed, and shrinks, lifts, ripples or stays still
- [ ] In See website, everything you can tap answers to it: buttons, linked words, pictures and drawings
- [ ] At the thickest line, every color still answers to a tap
- [ ] The arrows, zoom and "Pull for more room" show near the Pencil on a new iPad, and always on an older one
- [ ] See website > Share turns on a link that opens the website for anyone, without logging in, with its photos and fonts
- [ ] Turning the link off closes the website for them, and turning it on brings the same link back
- [x] Minus, plus and pulling a corner make a slide smaller and bigger smoothly, and the slide never touches the sides
      of the screen
- [ ] Minus and plus stay right under the slide, also while you scroll
- [ ] At 50% you can draw on every slide you see, and the ink lands exactly under the Pencil
- [ ] A picture of a design from Canva or Figma becomes a slide, and is still there on your other devices
- [ ] Everything on the home page moves at a calm speed

The home site comes with a privacy policy, a cookie policy, terms and the licenses of what we use. Keep them true:

- They say that there are no cookies, trackers, forms or files from other companies. Change them **before** adding any
  of those, and ask visitors first where the law requires it.
- Run `npm run licenses` after adding or updating a font or library. A test checks it.

**Logging in is a preview**, on its own branch, at `/login/`, `/signup/`, `/forgot/` and `/reset/`. It uses Supabase, on
the free plan, with everything kept in Mumbai. The rules for who can reach what are in `supabase/migrations`. The address
and key in `src/account/project.ts` are meant to be public; a secret key never belongs in this project. The login page comes
first: the home page and the drawing page send you there until you are logged in (the small script at the top of both).
Before it goes live:

- [x] The look is approved
- [x] There is a place online where people can only reach their own websites, photos and fonts
- [x] Logging in, signing up and resetting a password really work, with email and with Google
- [x] Websites, photos and fonts are saved to the account, and work already on a device is added to it
- [x] People can download and delete their account and everything in it
- [x] The privacy policy, cookie policy, terms and questions on the home site say what is saved online, with a contact
      address
- [x] The preview notice and `noindex` are removed
- [x] Google has a page about the app that people can read without logging in, as its login asks for: `/about/`
- [x] Emails are sent by Resend, as the privacy policy says, and reach everyone
- [ ] Google shows the name Doodle2Code and lets everyone in, not only test users

What comes next, in order:

1. A layout for phones
2. Downloading the website's code: a ZIP with `index.html` and `styles.css`, or copy it
3. Publishing on an address of your own (a link to look at your website is there: `/s/`, in `src/shared/`), together with:
   - backups, and older versions you can go back to, so the work no longer lives in one browser
   - a title, a description and a preview picture, so the website can be found and shared
   - the user's own logo instead of doodle2code's
4. Drawing tools that are still missing: colours for the whole website with a warning when text is hard to read,
   choosing what sits in front or behind, scribbling over something to delete it, and handwriting that becomes text
5. More templates, opening an existing website, Pencil gestures such as hover, and movement between slides: the same
   drawing on two slides (copies already remember that they are the same) moves smoothly from one place to the other
   while you scroll
6. Texture and real 3D models
7. The back end, and two people drawing on the same website at once

Along the way:

- Show it to five people, and record a short demo of one real page being made
- Before publishing opens to everyone: hosting costs, privacy rules for forms and accounts, and permission to use
  pictures from the web

## Later (v2)

- Native iPad app
- The back end: forms, saved data, accounts and payments, set up without drawing or code
- Accounts and cloud sync
- Push to GitHub
- Drawing a phone layout (v1 places elements absolutely, so pages don't reflow on phones)
- Learning your stroke style
- Templates and stock assets
- A pen tool
- AI generation of layouts
