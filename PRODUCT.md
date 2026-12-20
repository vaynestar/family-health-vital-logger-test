# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Elderly parents who read Simplified Chinese and log their own blood pressure on a phone, sitting next to a home monitor. Secondary: their adult child, who sets the app up once and reads the shared Google Sheet.

Confirmed struggles (owner, 2026-12-20): not knowing where to start, not knowing what to say, text too small, not being sure the reading was saved.

## Product Purpose
Turn the three numbers on a blood pressure monitor (高压, 低压, 心率) into a saved record by speaking one sentence. Success: a parent opens the app and knows what to do without being taught.

## Operating Context
Measure with a home monitor (the guide is based on an Omron HEM-7080: SYS, DIA, PULSE from top to bottom), then speak or type the numbers, check them, save. Two or three rounds can be averaged.

## Capabilities and Constraints
- Speech uses the browser's Web Speech API (`zh-CN`); parsing uses Gemini through `api/parse.js`, with a local parser when offline.
- Records live in IndexedDB first, then sync to Google Sheets by webhook or OAuth.
- A number that was not heard is never invented. It stays blank until the parent fills it in.
- The categories in `src/lib/bpCategory.js` and the wording written to the Sheet are fixed product facts.

## Brand Commitments
The heart-in-hands app icon (petrol blue, cream, red). All parent-facing copy is plain Simplified Chinese.

## Product Principles
1. One obvious action on every screen.
2. Say what to do in the words a parent would use.
3. Always show that a reading was saved.
4. Never guess a health number.
5. Family setup stays out of the parent's way.

## Accessibility & Inclusion
Older eyes and hands: body text at least 18px, touch targets at least 56px, text contrast at least 7:1 where practical, pinch zoom allowed, reduced motion respected, meaning never carried by colour alone.
