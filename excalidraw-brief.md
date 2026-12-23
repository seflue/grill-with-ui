# Excalidraw brief

You are drawing the visual's **diagram** kind with Excalidraw. [visual-brief.md](visual-brief.md)
still governs what you read, the source of truth, the header comment, and the reply. This file
replaces its drawing rules for diagrams.

The result is one or more **slides**: each diagram fills one 16:9 PowerPoint slide and makes one
point. `<session>/visual.html` is a copy of `excalidraw-visual.html` (in this file's folder),
which holds the elements as JSON and renders them with Excalidraw itself.

## Elements

Both the library and the diagrams use Excalidraw's shorthand, with `label` on a shape or an
arrow instead of a separate text element:

```json
{ "type": "rectangle", "id": "queue", "x": 100, "y": 350, "width": 320, "height": 140, "roundness": { "type": 3 }, "backgroundColor": "#a5d8ff", "fillStyle": "solid", "label": { "text": "Send queue", "fontSize": 36 } }
{ "type": "arrow", "id": "queue-agent", "x": 420, "y": 420, "width": 260, "height": 0, "points": [[0, 0], [260, 0]], "endArrowhead": "arrow", "label": { "text": "wakes", "fontSize": 30 } }
{ "type": "text", "id": "title", "x": 60, "y": 50, "text": "Sends outlive the agent", "fontSize": 48 }
```

Shapes are `rectangle`, `ellipse`, and `diamond`. A text's `x` is its left edge. Text is about
`characters × fontSize × 0.5` wide; plan with 0.6. Ids are unique within a diagram.

`visual.html` always holds this shorthand. What the tool takes depends on the server:

- **Canvas server** (`batch_create_elements`, `get_canvas_screenshot`): a live canvas that returns
  pictures. It silently drops `label` and renders an arrow's own text tiny, so translate for the
  call: a block's `label.text` → `text` and `label.fontSize` → `fontSize`; an arrow's label → its
  own `text` element just above the arrow's middle; `startElementId` and `endElementId` on
  arrows, with the ids of the blocks they join; `"fontFamily": "excalifont"` on all text. Stack
  the slides at `y` offsets of 1000, each on a transparent-stroke 1600 × 900 rectangle, and
  prefix ids with the slide (`s1-queue`).
- **View server** (`create_view`): takes the shorthand as a JSON string and returns no picture.
  Call `read_me` once first. Put one 4:3 camera before each slide's elements:
  `{ "type": "cameraUpdate", "width": 1600, "height": 1200, "x": 0, "y": -150 }`.

With both, use the canvas server. Either server's own guide covers element format only; for
sizes, colours, cameras, and decoration, this brief wins.

## Slide size

A slide is 1600 × 900 units with the origin at the top left. These sizes stay readable when it
is projected:

| Part | Rule |
|---|---|
| Title | `fontSize` 48, at the top left, on one line |
| Block label | `fontSize` 36, up to four words |
| Arrow label, note, tag | `fontSize` 30, up to three words on an arrow; 30 is the floor for all text |
| Margin | 60 clear on every side |
| Gap between blocks | 60, or the arrow label's width + 120 where a labelled arrow runs |
| Block | at least its label's width + 40 wide; label × 1.5 + 40 for an ellipse, × 2 + 40 for a diamond, or words break in the middle |
| Blocks on a slide | up to nine, in three to five groups; split a larger design into slides, one scenario each |

## Steps

1. **Message.** For each slide write the takeaway as one sentence; it becomes the title ("Sends
   outlive the agent", where "Send architecture" only names a topic). List the blocks and
   relations that sentence needs. Done when each one traces to a question, a term, or code you
   read.
2. **Library.** Before any diagram, design the building blocks this topic needs and write them to
   the scene's `library`: three to five kinds of block, one or two kinds of arrow, and the assumed
   tag. Each entry is `{ "name", "meaning", "elements" }`. Name the kinds after the topic's own
   `terms`. Each kind differs from the others in shape as well as fill, so it survives greyscale.
   Fills are neutral or one pastel, text is `#1e1e1e`, and one **accent** colour is reserved for
   the part the title is about. A dashed line always means assumed. Done when every item from
   step 1 has a block to be drawn with.
3. **Draw.** Build each diagram from copies of library elements, changing only id, position,
   size, and label, and write it to the scene's `diagrams` as `{ "elements": [...] }`. Choose the
   layout whose shape is the message: a pipeline for a sequence, a hub for fan-out, a loop for
   feedback, two columns for a comparison, nesting for containment. Read in one direction, left
   to right or top to bottom. Group by enclosing: a zone is an unlabelled rectangle behind its
   members, with its name as text in its top left corner. Arrows mean that something flows or
   acts, and their label says what (`appends`, `retry count`). A label sits at the arrow's
   midpoint, so a bent arrow gets a separate text beside its longest run instead. On a canvas server, save a
   `snapshot_scene`, clear the canvas, and draw the slides there too. Done when every item from
   step 1 is on a slide.
4. **Review.** Run the [review pass](#review-pass). Done when a full round changes nothing, or
   after three rounds.
5. **Publish.** Make `visual.html` and the tool show the same final diagrams: copy any fix made on
   the canvas into the scene, or, on a view server, send each finished slide once. If the tool
   fails at any step, finish `visual.html` without it and say so in your reply.

On a redraw, keep the library and every unaffected id and position. If the existing
`visual.html` was not made from the template, start at step 1.

## The file

Copy the template to `<session>/visual.html`, then fill in three places: the header comment, the
`<title>`, and the JSON in `<script id="scene">`. The renderer needs network, so the page does
too. For the `://` check in the visual brief, the template's renderer import is the one allowed
hit.

## Review pass

Review as a sceptical stranger seeing the slide for the first time.

**Look at it.** Render the slide and look at the picture: `get_canvas_screenshot` with that slide's
`elementIds`, or a browser tool on `visual.html`. With neither, work out each element's bounding
box, label width, and arrow path from the JSON, check those, and end your reply line with "not
checked visually".

**Geometry.** Every label fits inside its block. Blocks, labels, and arrows keep clear of each
other. Arrows start and end on the edge of the block they connect. As few arrows cross as
possible: move blocks first, then reroute. Everything is inside the margins, and blocks meant to
align share a coordinate.

**Message.** Apply each test and fix what it finds:

- **Squint:** blur the slide in your mind. The part the title is about stands out first; if not,
  give it the accent, more size, or more space, and take those from something else.
- **Text off:** imagine the labels gone. The layout still shows the relation (a flow, a loop, a
  split); if not, change the layout.
- **Delete:** take each element away in turn. If the title still holds, leave it out.
- **Cold read:** write down the takeaway from the picture alone. If it differs from the title,
  change the picture.

**Slop.** Each symptom has one fix:

| Symptom | Fix |
|---|---|
| A grid of identical boxes | Size by importance and arrange by relation |
| A colour per box | One meaning per colour, from the library |
| A vague name ("Service layer", "Processing") | The real name from the terms or the code |
| An arrow with no label, or "uses" | What flows or happens; a plain line only where it is obvious |
| A block or arrow with no source | Remove it |
| A block nothing connects to | Connect it, enclose it, or remove it |
| Two scenarios in one picture | One slide each |
| Icons, emoji, ornaments | Remove them |
| A subtitle or caption repeating the title | Remove it |
| A box around every piece of text | Plain text for notes |
| A legend for what labels already say | Remove it; keep one only for a meaning no label gives |
