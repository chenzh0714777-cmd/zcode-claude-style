# NOTICE

`zcode-claude-style` is an unofficial community adaptation of
[Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style) to the
ZCode desktop client. It is not affiliated with, sponsored by, or endorsed by
Anthropic, Z.ai (ZCode), or DeepSeek.

## Design tokens, motion & interaction models

Colour card seeds, OKLCH tone ladder values, motion durations/easings, mascot
sheet timing tables (`sheets.ts`), interaction thresholds (`TICKLE_CLICKS = 4`,
`TICKLE_GAP_MS = 450`, `LIFT_PX = 4`, hover bubble delay) and glyph ripple
parameters come from `Nwflower/dsh-claude-style`, MIT licensed. Copyright (c)
Nwflower and contributors.

## Fonts (SIL Open Font License 1.1)

Bundled under `assets/fonts/` with `assets/fonts/OFL.txt`:
- Inter (variable)
- Noto Serif (variable)
- JetBrains Mono (variable)

Anthropic Sans / Anthropic Serif / Anthropic Mono are proprietary and are **not**
shipped in this repository.

## Character & brand artwork (non-MIT)

- **Clawd pixel crab** (`assets/mascot/crab/`): character of Anthropic; all rights
  in the character remain with Anthropic. Artwork not covered by MIT.
- **Deepy pixel whale** (`assets/mascot/*.gif`): drawn by calmly-eating-bugs
  (`@wp3171216237`, <https://github.com/wp3171216237>), shipped by upstream with
  the author's permission. Keep this credit when redistributing.
- **Whalegirl pixel strips** (`assets/mascot/whalegirl/`): sprite frames from
  upstream `dsh-claude-style` (`packages/assets/src/mascot/whalegirl/`).
- **Claude / DeepSeek marks & wordmarks** (`assets/*.svg`): trademarks of their
  respective owners, used only to depict theme brand options.
