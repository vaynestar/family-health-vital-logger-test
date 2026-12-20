# Design

The blue enamel door plate: petrol blue from the app icon, white lettering, a thin white line inside the edge, on a cool white ground. Light, because parents use it at a table in daylight.

Tokens live in `tailwind.config.js`; shared classes in `src/index.css`; shared controls in `src/components/ui.jsx`.

## Colour
- `plate` #0e5578: the one main action on a screen, links, selection.
- `rec` #b3221f: recording, errors, deleting. Never for an ordinary button.
- `low` / `good` / `mild` / `warn` / `high`: reading levels, always with the word (偏低, 正常, 稍高, 偏高, 很高).
- `ground` #f1f6f9, white panels, `line` borders, `ink` and `ink-soft` text.

## Type
System Chinese sans, no web font. Smallest size 18px (`text-base`). Headings 30px, readings 36px and up.

## Controls
- `.plate`: the talk button. One per app.
- `.btn` with `.btn-main`, `.btn-plain` or `.btn-danger`: at least 60px tall, full width, icon plus words.
- Other touch targets at least 56px tall (48px wide for the stepper on phones under 360px).
- `Screen`: full-screen step with 返回 top left and the main action fixed at the bottom.

## Rules
- One main action per screen.
- Icons always come with words; the calendar arrows and the − / + steppers carry spoken labels.
- The three numbers always appear in monitor order: 高压, 低压, 心率.
- An unheard number is an empty box with a message, never a default.
- What was heard is read aloud before saving, and 存好了 after. Everything spoken is also on the screen.
- Every save ends on 存好了.
- Family setup and technical words stay in 家人设置.
- Motion only shows state: the listening pulse and button presses.
