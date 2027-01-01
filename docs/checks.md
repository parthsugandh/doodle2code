# Checks on real devices

What was tried on a real iPad, phone or laptop. An open box still has to be tried there; the automatic tests pass.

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
- [ ] On a slide, Shapes has no 3D, and a ready-made shape has no 3D button. While you make a logo, both do
- [ ] Draw something and tap 3D: a circle, a square, a triangle and a shape of your own. Turn it to every side, change its thickness, make it a button, and make it flat again
- [ ] Tap Words on something in 3D: the words go around a ball, a can, a cube and a drawing of your own, and turn along with Motion > Turn
- [ ] A button can have its own color for hover and for pressed, and shrinks, lifts, ripples or stays still
- [ ] In See website, everything you can tap answers to it: buttons, linked words, pictures and drawings
- [ ] At the thickest line, every color still answers to a tap
- [ ] The arrows, zoom and "Pull for more room" show near the Pencil on a new iPad, and always on an older one
- [x] See website > Share turns on a link that opens the website without logging in
- [ ] Someone who opens that link also sees its photos and fonts
- [ ] Turning the link off closes the website for them, and turning it on brings the same link back
- [x] Minus, plus and pulling a corner make a slide smaller and bigger smoothly, and the slide never touches the sides
      of the screen
- [ ] Minus and plus stay right under the slide, also while you scroll
- [ ] At 50% you can draw on every slide you see, and the ink lands exactly under the Pencil
- [ ] A picture of a design from Canva or Figma becomes a slide, and is still there on your other devices
- [ ] Everything on the home page moves at a calm speed

**The phone layout is built**, and is waiting for a test on an iPad and a phone:

- [ ] A shared link on a phone shows one column with words you can read, and nothing sticks out at the side
- [ ] Drawings, ink on photos and circled words are still in one piece there
- [ ] The phone button in See website shows the same on an iPad or a laptop
- [ ] With "Rearrange on phones" off, a slide stays exactly as drawn

**Downloading the code is built**, and is waiting for a test on a laptop and an iPad. A script compared it with See
website, slide by slide: every template, look, motion and 3D shape, on a laptop, an iPad and a phone.

- [ ] See website > Share > Get the code shows the files, and Copy this file copies one
- [ ] The ZIP opens, and index.html in it looks the same as See website
- [ ] Buttons, links between pages and 3D work in it
- [ ] On an iPad the ZIP arrives in Files

**Short names are built**, and are waiting for a test:

- [ ] See website > Share > Pick a short name saves a name, and says so when it is taken
- [ ] The short link opens the website on another device, and so does the long one
- [ ] The keyboard does not cover the box on a phone and an iPad
- [ ] Turning the link off closes both links

**The picture in a chat is live:**

- [ ] Share shows a picture of the first slide on an iPad, with the right fonts, photos and 3D shapes
- [x] WhatsApp shows the name and the picture when you send the link
- [ ] After a change to the first slide, opening Share renews the picture
- [ ] The website scrolls while Share is open, and a tap on it only closes Share
- [ ] Back to flat, at the top of the 3D window, brings back what you had before you tapped 3D

**Your own logo is built**, and is waiting for a test on the preview:

- [ ] Draw a logo on a slide and tap Logo in its menu. You see it before you save, and See website shows it at the top
- [ ] Logo, in the tools, shows the logos of all your websites. Edit opens one on its own sheet; Save keeps the change and Cancel does not
- [ ] Make a new one and Replace with a picture work, also for a website that is not open
- [ ] After you pick a picture, Sharp SVG and As it is both show what you get, and you use the one you see. See-through
      background and Save the SVG file work
- [ ] The tools still fit on the iPad, along every side of the screen
- [ ] A picture of your logo is not blurry and has no empty room around it
- [ ] Someone who opens your link sees your logo, also on the tab. Tapping it goes to the first page
- [ ] Made with Doodle2Code, at the bottom, goes to the front page

The home site comes with a privacy policy, a cookie policy, terms and the licenses of what we use. Keep them true:

- They say that there are no cookies, trackers, forms or files from other companies. Change them **before** adding any
  of those, and ask visitors first where the law requires it.
- Run `npm run licenses` after adding or updating a font or library. A test checks it.

**Logging in is live**, at `/login/`, `/signup/`, `/forgot/` and `/reset/`. Anyone can
open `/`: visitors see what Doodle2Code does, with Sign up and Log in, and logged in it is your home page. Only the
drawing page sends you to the login page (the small script at its top).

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

**Reshape is built.** Try it on an iPad:

- [ ] Pick the striped tool next to the eraser and circle a heading: the line is dotted. Pull a point of a letter, then Done
- [ ] Circle a drawing of your own, a picture and a part of a photo. Simple, Medium and Fine change how many shapes you get
- [ ] Circle an empty spot of a template: its background opens as shapes
- [ ] Color, Copy, Front, Delete, turning, making bigger and pinching all work with the Pencil and with a finger
- [ ] Undo brings back what was there before, and tapping reshaped sample words offers Back to words
- [ ] It looks the same in See website, on a phone, behind a shared link and in the code you download
- [ ] Open your second slide and tap See website: the buttons at the top are there right away
- [ ] In Logo, open a photo with many colors and choose Sharp SVG: it is drawn once, and stays
- [ ] That SVG looks like the photo, also up close: eyes, hair and patterns are there, and skin has no patches, also
      with trees behind you
- [ ] A photo without its background keeps its face too, and you still see through what was cut out
- [ ] Two fingers bring you closer to the picture in Logo, and on the sheet of your logo. One finger moves it then, two
      taps bring you closer and back, and the Pencil still draws right under its tip
- [ ] Your hand on the sheet while you draw does not zoom
- [ ] A logo with a soft shadow has clean edges as an SVG
- [ ] On a laptop, tap Draw, pick the striped tool and drag a circle with the mouse

**The older version is built.** Try it with your own account:

- [ ] Open a website you did not change for ten minutes and move something. Tap your letter, Websites, Older version: there it is without that change
- [ ] You see the slides as they were, with their photos, drawings and fonts
- [ ] Bring this back shows that version, and what you had just before takes its place. Undo works as well
- [ ] Delete a slide and close the page. Open it again: the older version still has that slide
- [ ] Without internet it says so, and nothing changes

**Your logo is inside the phone.** Tap See website, then the phone:

- [ ] Your logo is at the top of the phone, and the page buttons are at its bottom
- [ ] Both make room while you scroll down, and come back when you scroll up

**Your own phone is built.** Tap See website, the phone, and then its name:

- [ ] Your phone is in the list, and the website in it breaks its lines where your real phone does
- [ ] The whole phone fits on the screen, also when you turn the iPad
- [ ] It remembers your phone the next time

**Drawing without a Pencil is built**, for a laptop, a phone and an iPad:

- [ ] On a laptop: tap Draw, hold the mouse or the trackpad down and draw. The line keeps up
- [ ] On a phone: tap Draw and draw with your finger. Two or three fingers scroll
- [ ] Tapping something chooses it, and then dragging moves it
- [ ] On an iPad nothing changed: the Pencil draws, a finger scrolls

**A template is a whole website now.** Tap your letter, Websites, From a template:

- [ ] Before you pick one, See website says the slide is still empty, and its button brings you back
- [ ] Pick one: there are five slides (twenty with Mosaic), and the buttons on them go to another slide
- [ ] Change a word, delete a slide and add one. The new slide offers single templates in the same colors
- [ ] Undo brings the templates back
- [ ] On a dark slide you can see the phone and share buttons in See website
- [ ] Under Design, other letters change on all slides, and nothing overlaps. Undo brings the old ones back
- [ ] On a new website, choose colors and letters first and then a template: you get its slides in your own look

**The link arrow and Logo.** Tap a button on a blue slide:

- [ ] The white link arrow is beside it, and never on the button next to it. You can see the outline of what you tapped
- [ ] Tap the arrow and choose a slide. Then pull it with your finger, and with the Pencil
- [ ] Words and ready-made buttons have no Logo. A shape, a picture and what you drew do

**Websites come to life.** Tap your letter, Websites, From a template, Mosaic:

- [ ] See website: the heading rises word by word, and the mosaic grows tile by tile
- [ ] Scrolling is smooth on the iPad, the big text lights up, and the cards arrive one after the other
- [ ] Tap a tile of the mosaic: it changes
- [ ] Tap a heading or a button, then Motion, Scrolled to: every way shows itself when you pick it
- [ ] Design, Motion, Stays still: nothing moves anymore while you scroll
- [ ] The downloaded website does the same
- [ ] Shapes, Plain has a flower, star, leaf, arch, quarter and slope
- [ ] Your older websites look the same as before, and now arrive while you scroll

**Mosaic is our whole home page now.** Websites, From a template, Mosaic, then See website:

- [ ] Scroll from the top to the bottom. Tiles fly into place, the blue is painted over the black, five cards slide over each other, shapes fall, and pixels appear at the end
- [ ] The buttons at the top, the sixteen colorful ones and the links in the footer all go to the right slide
- [ ] Tap a question to open it, and again to close it. Tap a step on “Your start, step by step” too
- [ ] The same on a phone: everything is below each other, and nothing is cut off
- [ ] Choose a card and pull the round handle at its corner to turn it. It stops for a moment when it is straight
- [ ] Tap a slide in the row, then its name: “Button at the top” and “Next slide slides over it” work
- [ ] Tap a text, then Words: “Questions that open” makes a list of it

**The tutorial.** Tap See tutorial on the home page:

- [ ] Every step lights up the right thing, and the card never lies on it, on a laptop, an iPad both ways, and a phone both ways
- [ ] A big part, such as the slide, gets the card in a corner
- [ ] Menus open by themselves (the profile menu, Share, the code, Design, Motion, the slide menu) and close again at the next part
- [ ] The Motion steps play each way of moving on the practice button
- [ ] Try steps (draw a box, drag the star, circle to link) say “Done” once you did it, and never go on by themselves
- [ ] “Step 4 of …” and the part's name are on the card. Back, Next and Skip work on every step
- [ ] Close it halfway and come back with See tutorial: it offers “Go on at step …” and “Start again”
- [ ] Your own website is exactly as it was afterwards
- [ ] Sign up with a new email: the tour begins by itself once, the first time you open the drawing page. Log in again, or on another device: it does not
- [ ] Logged out, See tutorial works too, and the end of it brings you to Sign up

**The phone.** On a phone held upright:

- [ ] Draw, then the drawing tools: all five colors and More colors are in the second row, next to the line thickness
- [ ] On the home page the button with three lines opens How it works, Features, What’s next, Questions and See tutorial

**The front page, page not found and the same bar everywhere.** Log out, or use a private window:

- [ ] `/` shows what Doodle2Code does, a picture of it, and Log in and Sign up once, in the bar. Under the words: Start drawing, free, and See tutorial
- [ ] Start drawing, at the very bottom, asks you to log in
- [ ] About, Privacy, Terms and Cookies have the same bar: the logo, Log in and Sign up. Logged in: Start drawing
- [ ] Logged in, `/` is your home page, with See tutorial, just as before
- [ ] `/abuot` and `/a/b` say “Page not found”, with a button to the front page
- [ ] The long link of a website you stopped sharing still says “Nothing is shared here”
