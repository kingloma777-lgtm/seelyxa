# Production Baseline — recorded before the settings-engine migration

Recorded 2026-12-05, on the working tree at `seelyxa` HEAD `70a037b`.
Purpose: prove afterwards that adopting the token layer changed nothing the
merchant did not ask to change. Every number below is a command output, not an
estimate.

## 1. Gate baseline

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | exit 0, no output |
| Manifest | `npx twilight-check-manifest --strict` | `0 error(s), 0 warning(s)` |
| Tests | `npx vitest run` | **69 files / 641 tests, all passing** |
| `slideVideo.ts` parity | `diff seelyxa-react/app/lib/slideVideo.ts seelyxa/app/lib/slideVideo.ts` | **identical** — 2187 bytes, 64 lines both sides |

## 2. The production design vocabulary (what exists today)

`--s-radius: 16px` is the theme's only shape token, and Twilight's web
components read it. Everything else is a literal.

| Token | Value | Declared at | Consumers |
| --- | --- | --- | --- |
| `--s-radius` | `16px` | `01-settings/global.scss:16` | 1 (`04-components/options-panel.scss:113`) + Twilight web components |
| `--infinte-color` | `#c9c9c9` | `global.scss:17` | — |
| `--main-text-color` | `#231f1e` | `global.scss:18` | — |
| `--main-text-color-dark` | `#2b2d34` | `global.scss:19` | — |
| `--color-text` | `#7c8082` | `global.scss:20` | — |
| `--bg-gray` | `#c6c7ce1a` | `global.scss:21` | — |
| `--color-grey` | `#f5f7f9` | `global.scss:22` | — |
| `--color-light-grey` | `#eeeeee` | `global.scss:23` | — |
| `--font-sm` | `0.8685714286rem` | `global.scss:26` | — |
| `--mm-ocd-width` | `calc(100% - 51px)` | `global.scss:29` | mmenu |
| `--safe-top/-bottom/--flow-safe-*` | env() based | `global.scss:35-43` | 9 + 3 |

**Frequency of use in `app/styles`:** `--color-primary` 27, `--safe-bottom` 9,
`--rev-accent` 8, `--font-main` 3, `--font-ar` 3, `--color-primary-reverse` 3.

**Every token the settings engine would emit is read by ZERO production rules:**

```
--type-scale 0  --line-scale 0  --radius-scale 0  --radius-lg 0  --radius-xl 0
--surface-1  0  --surface-2   0  --surface-3      0  --ink-1     0  --ink-2 0
--fs-sm      0  --fs-base     0  --fs-lg          0  --shadow-sm 0
--bg-store   0  --bg-card     0  --motion-base    0  --ease-out  0
```

## 3. Hardcoded values that must become the token defaults

These are the values production actually renders. The token layer must be
configured so that, with an untouched panel, each one computes to the same
number.

### 3.1 Corner radius — the highest-risk item

`tailwind.config.cjs`:

| Utility | Literal today | Becomes (dev mapping) | Neutral value |
| --- | --- | --- | --- |
| `rounded` (DEFAULT) | `16px` | `calc(16px * var(--radius-scale, 1))` | scale 1 ⇒ **16px** ✅ |
| `rounded-large` | `22px` | `var(--radius-xl)` = `22px * var(--radius-scale)` | scale 1 ⇒ **22px** ✅ |
| `rounded-big` | `40px` | `calc(40px * var(--radius-scale, 1))` | scale 1 ⇒ **40px** ✅ |
| `rounded-tiny` | `3px` | `3px` (not tokenised) | **3px** ✅ |

**`RADIUS_BASE` must be 16** (decision taken). With `--radius-scale: 1` the
dev ramp `4/8/12/18/22 × 1` equals `4/8/12/18/22` — production has no rule
reading `--radius-sm/md/lg`, so the ramp introduces no new geometry until a
rule adopts it.

### 3.2 Typography

| Utility | Literal today | Neutral value under the token map |
| --- | --- | --- |
| `text-xxs` | `10px` | `calc(10px * var(--type-scale, 1))` ⇒ **10px** ✅ |
| `text-xxxs` | `8px` | `calc(8px  * …)` ⇒ **8px** ✅ |
| `text-icon-lg` | `33px` | `calc(33px * …)` ⇒ **33px** ✅ |
| `text-title-size` | `42px` | `calc(42px * …)` ⇒ **42px** ✅ |
| `text-22px` | `22px` | `calc(22px * …)` ⇒ **22px** ✅ |
| `base` font-size | browser 16px | `--fs-*` not read by any rule today ⇒ unchanged ✅ |
| `body` font-family | `var(--font-main)` (`app.css`) | must become `var(--font-body, var(--font-main))` — identical when unset ✅ |

### 3.3 Elevation

| Utility | Literal today | Neutral value |
| --- | --- | --- |
| `shadow` (DEFAULT) | `5px 10px 30px #2B2D340D` | `var(--shadow-card)` |
| `shadow-md` | `5px 10px 99px #2B2D340D` | `var(--shadow-md)` |
| `shadow-sm` | `0px 4px 15px rgba(1,1,1,0.06)` | `var(--shadow-sm)` |
| `shadow-lg` | *(not defined)* | `var(--shadow-lg)` |

**⚠️ Conflict:** production's `shadow` and `shadow-sm` literals do **not**
equal the dev ramp (`tokens.scss:211-215`, which are `color-mix` on
`--ink-1`). Under the dev mapping, `@apply shadow` on 33 sites would change
from `5px 10px 30px #2B2D340D` to the dev `--shadow-card`. That is a visible
change from an untouched panel — it violates the preservation rule.

**Resolution required in Batch 3:** declare `--shadow-card`, `--shadow-sm`,
`--shadow-md`, `--shadow-lg` in production's `tokens.scss` with the
**production literals as the defaults**, not the dev ramp. The dev ramp becomes
what the merchant gets when they *pick* a level.

### 3.4 Blast radius of tokenising the Tailwind map

`@apply` sites in `app/styles` — every one is a rule whose computed value must
be re-checked after Batch 3:

| Utility | Sites |
| --- | --- |
| `rounded` | **149** |
| `shadow` | **33** |
| `shadow-sm` | 9 |
| `text-base` | 24 |
| `text-lg` | 12 |
| `text-xl` | 12 |
| `text-sm` | 59 |
| `shadow-md` | 2 |
| `rounded-lg` / `rounded-xl` | 2 + 2 |
| `rounded-md` | 1 |

**Total ≈ 305 `@apply` sites.** None of them is required to change if the
neutral values above hold — but all 305 are where a mistake would show.

## 4. Token consumption contract

`globalVars()` emits **56** properties (`GLOBAL_VAR_NAMES`, `storeSettings.ts:1162`).
"Direct" = a stylesheet reads `var(--x)`. "Indirect" = another token or the
Tailwind map reads it. A token with neither is a **dead emission**.

### 4.1 Palette — the `--gs-*` channel (re-pointed by `global-settings.scss`)

| Property | Default | Consumed by | Element | Path |
| --- | --- | --- | --- | --- |
| `--gs-canvas` | *(unset)* | `global-settings.scss:89,186` | page canvas, `.app-inner` bg | indirect → `--bg-store` → `--bg-page` → body |
| `--gs-surface-1` | *(unset)* | `global-settings.scss:93` | `--surface-1`: cards, panels | indirect |
| `--gs-surface-2` | *(unset)* | `:94` | `--surface-2`: inputs, soft fills | indirect |
| `--gs-surface-3` | *(unset)* | `:95` | `--surface-3`: chips, sunken zones | indirect |
| `--gs-ink-1` | *(unset)* | `:98` | `--ink-1`: primary text | indirect |
| `--gs-ink-2` | *(unset)* | `:99` | `--ink-2`: secondary text | indirect |
| `--gs-ink-3` | *(unset)* | `:100` | `--ink-3`: muted text | indirect |
| `--gs-line-1` | *(unset)* | `:103` | `--line-1`: hairline borders | indirect |
| `--gs-line-2` | *(unset)* | `:104` | `--line-2`: emphasized borders | indirect |
| `--gs-*-night` (9) | *(unset)* | `:129-141` under `html.dark` | the same, at night | indirect |
| `--gs-card-surface` | *(unset)* | **`productCardSettings.ts:248`** | `--pc-bg`: product card bg | ⚠️ **lib, not styles** — dead until the card system migrates |
| `--gs-card-image-day/-night` | *(unset)* | `:109,146` | `--surface-media`: the image well | indirect |
| `--gs-shell-night` | *(unset)* | `:191` | `.app-inner` bg at night | indirect |

### 4.2 Background layer (composed in `storeBackground.ts`)

| Property | Consumed by | Element | Path |
| --- | --- | --- | --- |
| `--gs-bg-media-day` | `background.scss`, `:211` `html[data-gs-media]` | the page background layer | indirect |
| `--gs-bg-media-night` | same | background at night | indirect |
| `--gs-bg-media-size` | same | background sizing | indirect |
| `--gs-bg-media-position` | same | background position | indirect |
| `--gs-bg-media-repeat` | same | background repeat | indirect |
| `--gs-bg-scrim` | same | overlay wash over the background | indirect |
| `--gs-bg-scrim-night` | same | scrim at night | indirect |

### 4.3 Shape, layout, typography, elevation, controls, motion

| Property | Default when unset | Direct consumers (dev `app/styles`) | Element | Path |
| --- | --- | --- | --- | --- |
| `--radius-scale` | `1` | 7 | every `--radius-*` step | **direct** (tokens.scss:170-174) |
| `--radius-button` | *(per-surface)* | 5 | `.btn` corners | direct |
| `--radius-media` | *(per-surface)* | 5 | image well corners | direct |
| `--gs-radius` | *(unset)* | 1 | bridge | indirect |
| `--type-scale` | `1` | **420** | every `--fs-*` | direct |
| `--line-scale` | `1` | 215 | every `--lh-*` | direct |
| `--density` | `1` | 16 | `--gutter`, `--section-gap` | direct |
| `--container-max` | `1440px` | 1 | `.container` | direct |
| `--gs-container` | *(unset)* | 1 | `html[data-gs-container] .container` | indirect |
| `--gs-gutter` | *(unset)* | 1 | `--gutter` | indirect |
| `--gs-section-gap` | *(unset)* | 1 | `--section-gap` | indirect |
| `--font-body` | *(unset)* | 1 (`app.css:19`) | `body` font-family | **direct** — the one place a font setting lands |
| `--font-heading` | *(falls back)* | 7 | headings | direct |
| `--fw-heading` | *(unset)* | 5 | heading weight | direct |
| `--shadow-xs` | *(ramp)* | 1 | small elevation | direct |
| `--shadow-sm` | *(ramp)* | 3 | `@apply shadow-sm` | direct |
| `--shadow-md` | *(ramp)* | 0 direct / **2 via tailwind:193** | `@apply shadow-md` | **indirect only** |
| `--shadow-lg` | *(ramp)* | 2 | `@apply shadow-lg` | direct |
| `--shadow-card` | *(ramp)* | 1 (`tailwind:190`) | bare `@apply shadow` × 33 | **indirect** |
| `--shadow-night` | *(unset)* | 2 | night elevation | direct |
| `--btn-h` | *(per-surface)* | 2 | button height | direct |
| `--btn-fs` | *(per-surface)* | 2 | button label size | direct |
| `--btn-fw` | *(per-surface)* | 2 | button label weight | direct |
| `--icon-size` | `18px` | 3 | icon glyph size | direct |
| `--motion-scale` | `1` | **46** | every `--motion-*` | direct |
| `--ease-out` | *(house curve)* | 5 | transitions | direct |
| `--ease-in-out` | *(curve)* | 4 | transitions | direct |
| `--ease-utility-out` | *(curve)* | *(via tokens)* | transitions | indirect |
| `--ease-utility-in-out` | *(curve)* | *(via tokens)* | transitions | indirect |
| `--overlay-alpha` | `0.5` | 4 | `--scrim` | direct |

### 4.4 Dead emissions — must be resolved in Batch 3, not shipped blind

| Property | Why it is dead | Decision |
| --- | --- | --- |
| `--gs-card-surface` | only `productCardSettings.ts` reads it; that module is deferred | 🎯 ship the emission but **document it as inert** until the card system migrates; do not let it count as "integrated" |
| `--ease-utility-out` / `-in-out` | read only by `tokens.scss` itself | acceptable — a token consumed by a token is a real chain |

**Rule for Batch 3:** a token whose only consumer is another token is
integrated. A token with **no consumer at all** is a defect and gets reported,
not counted as done.

## 5. What "preserved" means, as a checklist

After Batch 3, with an untouched panel, all of the following must hold:

1. `rounded` computes to `16px` on all 149 sites.
2. `rounded-large` computes to `22px`; `rounded-big` to `40px`; `rounded-tiny` to `3px`.
3. `text-xxs` → `10px`, `text-xxxs` → `8px`, `text-icon-lg` → `33px`,
   `text-title-size` → `42px`.
4. `shadow` → `5px 10px 30px #2B2D340D`; `shadow-sm` → `0px 4px 15px rgba(1,1,1,0.06)`;
   `shadow-md` → `5px 10px 99px #2B2D340D`.
5. `body` font-family resolves to whatever `--font-main` is today.
6. `--s-radius` stays `16px`.
7. No new custom property is read by a rule that did not read it before,
   except the ones this table lists as intended.
8. `.app-inner` background, page canvas and all surfaces are unchanged.
9. Light/dark unchanged (production has no `html.dark` palette today — adding
   one must not repaint light mode).
10. RTL unchanged.

## 6. Known gaps recorded before any change

1. `--font-xsm` and `--font-md` are **read** by `04-components/product.scss:120,128,131`
   but **never declared** anywhere in production. Unrelated to this migration;
   recorded so it is not mistaken for a regression we caused.
2. Production has **no** `html.dark` block. `global-settings.scss` introduces
   one; it must be scoped so light mode is untouched.
3. Production's `critical.scss` and `critical-product.scss` import
   `01-settings/global` only. Adding `tokens` + `global-settings` + `background`
   is required, or first paint flashes un-tokenised.
