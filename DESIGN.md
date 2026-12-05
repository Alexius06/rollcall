---
name: RollCall
description: A warm, dark consumer app that proves a student was in the room, with one violet for everything you can press.
colors:
  obsidian: "#141216"
  charcoal: "#1F1B24"
  graphite: "#2A2531"
  ash: "#3A3343"
  line: "#2B2631"
  bone: "#F3EFF7"
  stone: "#B8AEB4"
  dim: "#998E96"
  action: "#6D4DFF"
  action-hi: "#8166FF"
  action-lo: "#5A3BE6"
  iris-50: "#EEEAFF"
  iris-100: "#D9D1FF"
  iris-300: "#A897FF"
  iris-700: "#3B2C86"
  iris-800: "#2B2160"
  iris-900: "#211A40"
  verdant: "#4CC38A"
  signal: "#F0B44C"
  madder: "#F06A5D"
  parchment: "#F4F1FA"
  ink: "#17131D"
typography:
  display:
    fontFamily: "Replica, Geist Variable, ui-sans-serif, sans-serif"
    fontSize: "76px"
    fontWeight: 700
    lineHeight: 0.82
    letterSpacing: "-5px"
    fontFeature: "tnum"
  headline:
    fontFamily: "Replica, Geist Variable, ui-sans-serif, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.035em"
    fontFeature: "tnum"
  title:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.35
    fontFeature: "ss01"
  body:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "ss01"
  label:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.3
    fontFeature: "ss01"
  caption:
    fontFamily: "Geist Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
    fontFeature: "ss01"
rounded:
  chip: "8px"
  field: "16px"
  plate: "20px"
  card: "24px"
  sheet: "28px"
  panel: "32px"
  frame: "40px"
  full: "9999px"
spacing:
  gutter-phone: "16px"
  card-pad: "20px"
  card-pad-lg: "24px"
  page-gutter: "20px"
  page-gutter-lg: "40px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "#FFFFFF"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.action-lo}"
  button-primary-disabled:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.dim}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    rounded: "{rounded.field}"
    padding: "0 20px"
    height: "48px"
  button-outline-hover:
    backgroundColor: "{colors.graphite}"
  button-soft:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.bone}"
    rounded: "{rounded.field}"
    height: "48px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.madder}"
    rounded: "{rounded.field}"
    height: "48px"
  input:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.bone}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "48px"
  input-search:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.bone}"
    rounded: "{rounded.full}"
    height: "44px"
  card:
    backgroundColor: "{colors.charcoal}"
    textColor: "{colors.bone}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  hero-card:
    backgroundColor: "{colors.iris-900}"
    textColor: "#FFFFFF"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  status-pill:
    backgroundColor: "rgba(0,0,0,0.25)"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "32px"
  segmented-track:
    backgroundColor: "{colors.obsidian}"
    rounded: "{rounded.full}"
    padding: "4px"
  segmented-option-active:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.full}"
    height: "40px"
  code-chip:
    backgroundColor: "{colors.iris-900}"
    textColor: "{colors.iris-100}"
    typography: "{typography.caption}"
    rounded: "{rounded.chip}"
    height: "24px"
    padding: "0 8px"
  checkin-disc:
    backgroundColor: "{colors.action}"
    textColor: "#FFFFFF"
    rounded: "{rounded.full}"
    size: "150px"
  verdict-disc:
    backgroundColor: "{colors.verdant}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.full}"
    size: "150px"
  sheet:
    backgroundColor: "{colors.charcoal}"
    rounded: "{rounded.sheet}"
  rail-tab-active:
    backgroundColor: "{colors.charcoal}"
    textColor: "{colors.bone}"
    rounded: "{rounded.field}"
    height: "48px"
---

# Design System: RollCall

## Overview

**Creative North Star: "The Friendly Witness"**

A consumer app that happens to be rigorous. The ground is a warm plum-black, cards sit one tonal step above it with soft 24px corners and hairline borders, and the words are plain. Nothing looks like an admin dashboard and nothing opens on a raw camera viewfinder: the student sees the time, the session and both sensor locks, presses one large ring, and gets a verdict with the distance behind it. The host sees what is live, opens the room, projects the code and clears the review queue.

One saturated violet carries the whole interactive layer. It marks what you can press and which control is selected, and nothing else gets to borrow it. Status has its own vocabulary (amber for live or waiting, verdant for verified, madder for rejected), always as a round glyph next to a word. Big numbers (clocks, headcounts, distances, page titles) are set in Replica Bold, crushed tight; everything you read is Geist.

Density is relaxed on the phone (one hero card, one ring, a two-tab bar) and moderate on the desktop console (a 264px rail, a hero card, one filterable table card). The projected room is the one place the world flips to light: dark ink on a pale lavender sheet, because projectors wash out dark interfaces.

**Key Characteristics:**
- Warm plum-black ground, tonal card steps, hairline borders; depth from tone first, shadow second.
- One violet (#6D4DFF) for pressable things and the selected control state.
- Round status glyph plus a word, every time.
- Replica Bold crushed to -5px on display sizes; Geist Variable with `ss01` for all reading text.
- A violet light field only behind hero cards.
- Projector mode inverts to ink on parchment.

## Colors

A warm dark neutral ladder with a plum cast, one electric violet for action, and three status hues that never stand in for each other.

### Primary
- **Press Violet** (action, #6D4DFF): primary buttons, the Check in disc, the brand tile, the selected rail-tab count, the text selection highlight. Hover deepens to **Press Violet Low** (action-lo); the brighter **Press Violet High** (action-hi) draws the scanning ring around the lens, focused input borders and the QR countdown bar.
- **Iris scale** (iris-50 to iris-900): the violet family used off the press layer. iris-300 is the focus outline, caret, active nav icon and scan line; iris-100 is secondary text on violet fields; iris-800 is the avatar ground; iris-900 is the hero field base and course-code chip ground.

### Secondary (status)
- **Verdant** (#4CC38A): verified and approved. The check-in verdict disc, the success distance, the "locked" sensor dot.
- **Signal Amber** (#F0B44C): live, waiting or awaiting review. The live beacon glyph, unlocked sensor arcs (dashed), pending notices.
- **Madder** (#F06A5D): rejected, out of bounds, destructive. The out-of-bounds distance, input error borders, the End-session confirm and danger buttons.

### Neutral
- **Plum Obsidian** (obsidian): the app ground, input wells, segmented tracks, text on light status discs.
- **Charcoal Plum** (charcoal): cards, sheets, drawers, the attendee tab bar.
- **Graphite Plum** (graphite): raised and hover states, soft buttons, empty progress tracks, the toast.
- **Ash** (ash): input and outline-button borders, sheet grab handle, scrollbar thumb.
- **Hairline** (line): card borders, dividers, ring tracks.
- **Bone** (bone): primary text; the selected segmented option fills with it.
- **Warm Stone** (stone): secondary text, field labels.
- **Dim** (dim): tertiary text, placeholders, inactive nav.
- **Parchment** (parchment) and **Projector Ink** (ink): the projector sheet and its type, and the QR plate everywhere the code is drawn.

### Named Rules
**The Pressable Violet Rule.** Action violet appears only on things you can press and on the selected or active state of a control. Status, data and decoration never use it.

**The Three Verdicts Rule.** Amber means live or waiting, verdant means verified or approved, madder means rejected. Neutral states (excused, paused, closed, scheduled, not checked in) stay in bone or stone. No status is ever expressed by colour alone.

**The One Light Field Rule.** A light field (two radial glows over a deep base) is reserved for hero cards. Each course carries its department's hue (SEN violet, CSC teal, PCH orchid, MTH cobalt, GST copper, BCH moss; see `courseField()`), so the attendee session card and each Live now card take their course's colour; the auth statement panel keeps violet. Buttons stay action violet whatever the field.

## Typography

**Display Font:** Replica Bold (licensed, self-hosted at `src/assets/fonts/Replica-Bold.ttf`, weight 700 only), falling back to Geist Variable
**Body Font:** Geist Variable (via `@fontsource-variable/geist`), falling back to ui-sans-serif and system-ui

**Character:** Replica is a squared, engineered grotesk that turns clocks and counts into objects; crushed tight, the numerals lock together into a single shape. Geist keeps everything you read calm and neutral, with stylistic set 01 on globally. Display type is always tabular so ticking numbers do not jitter.

### Hierarchy
- **Display** (Replica 700, 56px to 96px, line-height 0.78 to 0.86, -5px): the attendee clock (76px), verdict distance (96px), headcounts (72px on the hero, `clamp(96px, 11vw, 168px)` in the room), page titles such as Host console (64px, 80px from `sm`) and History (56px), the auth statement (`clamp(64px, 6.4vw, 112px)`).
- **Headline** (Replica 700, 26px to 44px, line-height 0.9 to 1.02, -0.035em): sheet and drawer titles (30px), room title (30px, 38px from `sm`), auth form titles (40px), section titles (28px), counter values (36px, 44px), the Check in disc label (28px).
- **Small display** (Replica 700, 14px to 22px, -0.035em): greeting line (21px), wordmark (20px), AM/PM (22px), dial percentage.
- **Title** (Geist 600, 17px): session names on hero cards; 15px semibold for hero stat values.
- **Body** (Geist 400, 15px, relaxed leading): form text, button labels (500), descriptions; 14px for secondary copy; cap long text at about 42ch.
- **Label** (Geist 500, 13px): field labels in stone, status marks, table metadata.
- **Caption** (Geist 500, 12px): tab bar labels, stat terms, code chips (600, slight positive tracking).

### Named Rules
**The Crush Threshold Rule.** Display type at 56px and above takes -5px tracking (`crush`), the owner's pin. Below 56px Replica takes -0.035em (`display`). Never apply -5px to smaller sizes; the letters collide.

**The Two Voices Rule.** Replica is for numbers and titles you glance at; Geist is for anything you read. Replica never sets a sentence of body copy.

## Layout

**Attendee (mobile-first).** A 430px phone column, full-bleed on phones and framed on desktop (40px corners, hairline border, deep drop shadow, on a near-black backdrop). Order from the top: greeting row (avatar with presence dot, greeting, date, attendance dial at the right), the violet hero session card inset 16px, then the 288px check-in ring filling the remaining height, then a 68px two-tab bar pinned to the bottom with safe-area padding. Actions live in the thumb zone; sheets slide up inside the frame.

**Host console (desktop).** A 264px sticky rail (wordmark, New session, vertical tabs, account card pinned at the bottom) beside a main column capped at 1240px with 20px, 32px and 40px gutters at `sm` and `lg`. Below `lg` the rail collapses into a 64px top bar and the tabs become a segmented pill. The title row places the date over the crushed title, with three compact counters to the right.

**Live room.** A 1320px max-width two-column grid at `xl` (1.5fr stage plus telemetry, 1fr controls plus review queue), stacking below. Projector mode is a fixed full-viewport sheet sized in viewport units (4vw padding, clamp-based type) with the QR plate on the left in landscape.

**Rhythm.** Cards pad 20px, 24px from `sm`; a 16px gap between stacked cards on the phone and 24px on the desktop. Touch targets are at least 44px (buttons 48px, compact 40px and 44px).

## Elevation & Depth

Depth is mostly tonal: obsidian ground, charcoal card, graphite raised, each step slightly lighter and warmer. Hairline borders (line) define edges more than shadows do. The one structural shadow is the card shadow, a faint inner top highlight plus a long soft drop, used on cards and the Check in disc. Overlays add a 60% black scrim with a 2px backdrop blur. Glass appears only on status pills over violet fields (25% black, 10% white inset ring, small blur).

### Shadow Vocabulary
- **Card** (`box-shadow: 0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 40px -24px rgba(0,0,0,0.8)`): cards and the Check in disc at rest.
- **Phone frame** (`box-shadow: 0 40px 100px -40px rgba(0,0,0,0.9)`): the 430px attendee frame on desktop only.
- **Projector plate** (`box-shadow: 0 30px 80px -40px rgba(23,19,29,0.35)`): white plates on the parchment sheet.

### Named Rules
**The Tonal Step Rule.** Lift a surface by moving one step up the neutral ladder (obsidian to charcoal to graphite), not by adding a bigger shadow.

**The Projector Paper Rule.** Anything projected inverts to projector ink on parchment with white plates; the dark world never goes on the wall.

## Shapes

Soft and friendly, never sharp. Cards 24px, fields and primary buttons 16px, QR plates and the console account card 20px, bottom sheets 28px on top, the auth statement panel and projector plates 32px, the phone frame 40px, course-code chips 8px. Pills (fully round) are reserved for status pills, segmented controls, the search field, secondary and icon buttons and count badges; primary buttons keep the 16px field corner. Circles carry the signature: the check-in ring, the lens, the verdict disc, the attendance dial and every status glyph. The brand mark is a 3x3 matrix of softly rounded squares forming a V.

## Components

### Buttons
Tactile and confident: a slight press-in (scale 0.98) on every button.
- **Shape:** gently rounded (16px), 48px tall, 20px side padding, Geist 15px medium, icon gap 8px.
- **Primary:** press violet with white text; hover deepens to action-lo; disabled goes graphite with dim text.
- **Outline:** transparent with an ash border and bone text; hover fills graphite and lifts the border to dim.
- **Soft:** graphite fill, bone text; hover to ash.
- **Danger:** transparent, madder text, madder border at 50%; hover adds a 10% madder wash.
- **On violet fields:** a full-width secondary pill (white 20% border, 15% black fill) or a white button with ink text (Open room).
- **Focus:** a 2px iris-300 outline offset 2px on every focusable element.

### Status Mark
The status vocabulary. A 10px round glyph and a word, 13px medium, coloured by meaning: filled circle for verified and approved, half-filled for waiting, struck-through for rejected, bar for excused, twin bars for paused, dashed ring for scheduled, hollow for inactive, and a pulsing beacon dot for live. The `pill` variant (32px, round, 25% black glass) sits on hero cards; `invert` turns it to ink for the projector.

### Segmented Control
A round obsidian track with a hairline inset ring and 4px padding; options are round, 40px (32px compact). The selected option fills bone with obsidian text; others are stone, hovering to graphite. Arrow keys move the selection.

### Cards / Containers
- **Corner Style:** 24px.
- **Background:** charcoal with a hairline border and the card shadow.
- **Hero card:** the course's light field, a 10% white inset ring, white and iris-100 text, white 15% dividers.
- **Internal Padding:** 20px, 24px from `sm`.

### Inputs / Fields
- **Style:** obsidian well, ash border, 16px corners, 48px tall, 16px side padding, 15px text, dim placeholder, iris-300 caret. Search fields are round, 44px, with a leading icon.
- **Hover / Focus:** border lifts to dim on hover; on focus it becomes action-hi with a 2px violet ring at 30%.
- **Error:** madder border and ring, a madder alert icon, and a message that says what to type.
- **Label:** 13px medium stone above the field.

### Navigation
- **Attendee tab bar:** two equal tabs on a 95% charcoal bar with blur and a hairline top border; 22px icon over a 12px label; active is iris-300 with a heavier stroke, inactive dim.
- **Console rail:** 48px tabs with 16px corners; active sits on charcoal with a hairline ring, an iris-300 icon and a violet count badge; inactive is stone, hovering to charcoal at 60%.

### Sheets and Drawers
Charcoal panels. On the phone a bottom sheet with 28px top corners and a 44px ash grab handle; on the desktop a right drawer up to 540px, inset 12px with card corners from `sm`. Headline title, round 44px graphite close button, a hairline-topped footer for actions. They slide in over 300ms on cubic-bezier(.22,1,.36,1) and trap focus.

### Check-in Ring (signature)
The memorable moment. A 300px concentric target: two faint violet discs, a hairline track, and two 6px arcs (left for GPS, right for the room beacon) that are dashed amber while finding and turn solid action-hi once locked; the arcs are part of the press control, telling the student the button is ready. At its centre the 150px violet Check in disc, rippling softly when both locks are ready. On press the disc grows to 176px and becomes the camera lens: a dark well with drifting light, the host's QR plate sliding into view and an iris scan line. Once checked in, the centre becomes a verdant verdict disc carrying the time and the distance from the room point.

### Attendance Dial
A small ring gauge (48px in the greeting row, 68px in history): a hairline track, a 6px rounded progress arc and the percentage in small Replica. The arc is drawn in bone, never violet, because the dial is data, not a control.

### Violet Hero Session Card
The attendee's first card: status pill and course code at the top, the 76px crushed clock with AM/PM, the session line, a three-column stat row (Starts, GPS, Beacon) whose sensor values carry a verdant or pulsing amber dot, and a full-width Class excuse pill.

## Motion

Less motion, executed well. Every value lives in `src/lib/motion.js`; Tailwind mirrors the CSS ones (`ease-motion`, `duration-press`, `duration-state`).

- **One spring** (stiffness 260, damping 26, mass 1: unhurried, a touch of overshoot, settles in about 300–550 ms) for sheets, drawers, the check-in disc, press release and sliding selection pills.
- **One curve**, `cubic-bezier(0.22, 1, 0.36, 1)`, for entrances (600 ms) and quicker exits (300 ms). Nothing should feel rushed.
- **One stagger**, 70 ms, capped at 8 siblings. Content arrives by fading in, rising 16 px and sharpening from a 6 px blur (the focus-in), which is dropped once settled.
- **The focal moment** is the check-in disc: it springs from rest to the full lens when scanning, then the verdict springs in where it was. Scale and opacity only.
- **Views** fade and settle forward from 98.5% scale, then their content rises in order: header, hero, then the working area. Lists stagger their rows.
- **Press**: buttons scale to 0.97 (CSS); the check-in disc presses on the spring.
- **Sheets** rise from the bottom edge and can be dragged down by the handle to close. Drawers travel 32 px.
- **Two slow pulses, and only these loop**: the Live glyph's core breathes out to its ring (2.8 s, from 50% opacity), and a halo grows 8% behind the Check in disc while it is ready (3.6 s, from 32% opacity). Each rests between beats. Values in `PULSE`.
- **Never**: other looping or attention-seeking motion, count-up numbers, animated width or height, rotation, bounce. One moving thing at a time.
- **Reduced motion**: not honoured, by owner decision (Dec 2026). Motion is always on: `FULL_MOTION = true` in App.jsx sets `MotionConfig reducedMotion="never"`, and index.css has no `prefers-reduced-motion` override, so springs, pulses, keyframes and presses run the same on every device. No URL parameter changes this.

## Do's and Don'ts

### Do:
- **Do** keep action violet (#6D4DFF) for buttons, the Check in disc and the selected control state only.
- **Do** pair every status with a round glyph and a word through the Status Mark.
- **Do** set Replica Bold at -5px for display sizes of 56px and up, and at -0.035em below.
- **Do** lift surfaces by one tonal step (obsidian, charcoal, graphite) with hairline borders before reaching for shadow.
- **Do** keep light fields on hero cards only, coloured by course.
- **Do** invert anything projected to ink (#17131D) on parchment (#F4F1FA).
- **Do** keep mobile actions in the thumb zone with touch targets of at least 44px.
- **Do** show the evidence behind a verdict: the distance in display type, the limit on a bar.

### Don't:
- **Don't** use violet for status, charts, counts or decoration.
- **Don't** let colour alone carry a status.
- **Don't** apply -5px tracking below 56px or set body copy in Replica.
- **Don't** use cool slate or zinc greys; the neutrals are warm plum.
- **Don't** project the dark interface.
- **Don't** spread a light field onto ordinary cards; ordinary cards show the course hue only in the code chip.
- **Don't** make primary buttons fully round; pills are for status, segmented controls, search and secondary actions.
