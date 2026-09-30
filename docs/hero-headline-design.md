# Hero headline update

Confirmed design: keep Ly Hoa Nam fixed and crossfade four phrases adapted from the existing team strengths every three seconds. Reserve the tallest phrase height with overlapping CSS grid items. Provide a pause control, a stable screen-reader headline, and a static first phrase for reduced motion. Pause rotation while the page or hero is hidden or the skills drawer is open. Use existing React and CSS; no dependencies, network requests, or data collection.

The user chose subtle fades over typewriter animation or static copy, then confirmed the wording and requested a three-second interval and removal of the entire About section. Remove its navigation link, target the scroll cue at Experience, and renumber Experience to 01. Keep existing source strengths for content reference.

Validation: TypeScript and production build; browser checks for timing, stable layout, mobile navigation, and reduced motion when available.
