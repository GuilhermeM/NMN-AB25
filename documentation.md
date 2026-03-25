# NMN|CART|AB25 — Implementation Documentation

## Test Overview

| Field            | Value                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------ |
| **Test ID**      | NMN|CART|AB25                                                                              |
| **Site**         | nominalx.com                                                                               |
| **Section**      | Mini cart (slide cart — `#slidecarthq`)                                                    |
| **Platform**     | Varify (IIFE method)                                                                       |
| **Countries**    | USA, Canada, UK                                                                            |
| **Goal**         | Increase AOV and conversion by combining free shipping bar, free gift item modal, and gift box progress bar |

### Variations

| File               | Description                                                        |
| ------------------ | ------------------------------------------------------------------ |
| `ab25-variation.js` | **V1 (Original)** — Shipping bar + Free gift modal + Gift box progress bar (3 features) |
| `ab25-v2.js`        | **V2** — Shipping bar + Free gift modal only (Gift box progress bar removed) |

---

## Hypothesis

If we add an automatic "Free Item Unlocked" popup that appears once the cart reaches $200, send users to the clearance collection to choose their free item, keep a free shipping progress bar sharing the same bar when users reach the free shipping threshold, and create a custom gift box progress bar — we expect to increase average order value and final conversion rate.

---

## Architecture Overview

### V1 (`ab25-variation.js`)

The test is a **single IIFE** injected via Varify that manages **3 independent features** in the mini cart:

```
IIFE
├── Feature 1: Shipping + Free Gift Progress Bar (value-based, single bar)
├── Feature 2: Free Item Unlocked Modal (triggered at $200)
└── Feature 3: Gift Box Progress Bar (item-count-based, 4 visual steps)
```

### V2 (`ab25-v2.js`)

Simplified version with **2 features** — the Gift Box Progress Bar (Feature 3) has been removed:

```
IIFE
├── Feature 1: Shipping + Free Gift Progress Bar (value-based, single bar)
└── Feature 2: Free Item Unlocked Modal (triggered at $200)
```

**What was removed in V2:**
- `egGetQualifyingItemCount()` — qualifying item counter
- `egBuildGiftBoxBar()` / `egUpdateGiftBoxBar()` — gift box bar build & update functions
- `stepCheckSVG` — CDN checkmark image reference
- All `.eg-gift-*` CSS rules and responsive breakpoint styles
- Gift box bar update call from `egUpdateAll()`

### Shared Infrastructure
- `waitForElement()` — polls DOM for selector readiness
- `XMLHttpRequest.prototype.send` override — detects cart AJAX changes (`/cart`)
- Country/currency detection via `Shopify.currency.active` (or equivalent Shopify window variables)
- Cart value calculation from mini cart DOM
- Qualifying item count from mini cart DOM (V1 only — reuses existing logic)

### Body Class
Add `EG-AB25-MINICART` to `document.body` when the test initializes (replaces previous `EG-AB16-MINICART`).

### Side Effects
- Hides the existing `.rewards` element inside the slide cart: `.EG-AB25-MINICART .slidecarthq .rewards { display: none !important; }`

### Insertion Points
The progress bar(s) are wrapped inside a single `<div class="eg-ab25-wrap">` container, inserted inside `.slidecarthq`, after `.slidecarthq > .announcements`:

**V1:**
1. **Gift Box Progress Bar** — first child (appears at top)
2. **Shipping + Free Gift Progress Bar** — second child (appears below gift box bar)

**V2:**
1. **Shipping + Free Gift Progress Bar** — only child

---

## Feature 1: Shipping + Free Gift Progress Bar

### Purpose
A single horizontal progress bar with **two milestones** showing progress toward free shipping and free gift item.

### Thresholds

| Country | Free Shipping Threshold | Free Gift Item Threshold | Currency |
| ------- | ----------------------- | ------------------------ | -------- |
| USA     | $75 USD                 | $200 USD                 | USD      |
| Canada  | $160 CAD                | $200 CAD                 | CAD      |
| UK      | Always free             | $200 GBP                 | GBP      |

### Country/Currency Detection
Use Shopify's built-in JavaScript variables to determine the user's country/currency:
- `Shopify.currency.active` — returns active currency code (e.g., `USD`, `CAD`, `GBP`)
- Fallback: check `window.Shopify.country` or locale data

```
Detection logic:
if currency === "CAD" → Canada thresholds
if currency === "GBP" → UK thresholds
else → USA thresholds (default)
```

### Cart Value Calculation
Read the cart subtotal from the mini cart DOM. The cart footer area contains the subtotal value. Parse and use the numeric value in the detected currency.

### Visual Design (from SVGs)

#### Layout Structure
```
┌─────────────────────────────────────────────────────┐
│  [Text Line 1]                    [Text Line 2]     │  ← info text above bar
│  ┌──────────────────────────────────────────────┐   │
│  │ 🚚 ████████████████░░░░░░░░░░░░░░░░░░░░ 🎁  │   │  ← progress bar
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

- **Bar background (track):** White with `border: 1px dashed rgba(28,27,27,0.4)`, `overflow: visible`
- **Bar fill:** `#54684E` (olive green), `border-radius: 12px`, `border: 1px solid #54684E`, positioned with `top: -1px; left: -1px; height: calc(100% + 2px)` to overlap the track border
- **Bar height:** 24px, `border-radius: 12px` (pill shape)
- **Overall container background:** `#F4F4F4`
- **Container height:** content-based (padding `10px 16px 12px` + text + bar)

#### Icons
- **Truck icon (left end of bar):** Delivery truck SVG stroke icon, color `#54684E` when not achieved, `white` when on filled section
- **Gift icon (right end of bar):** Gift box SVG stroke icon, color `#54684E` when not achieved, `white` when fully complete
- **Checkmark badge:** Green circle (14x14px, `#54684E` fill) with white border and white checkmark stroke inside — appears on top-right of each icon when its milestone is reached

#### Bar Fill Progression
The bar fills proportionally based on cart value relative to the **higher threshold** ($200):
- `fill width = min((cartValue / freeGiftThreshold) * 100, 100)%`
- The truck icon position is at `(shippingThreshold / giftThreshold) * 100%` of the bar (UK: fixed at `5%` since shipping is always free)
- The gift icon is positioned at `96%` of the bar (not 100%, to keep it visually inside the track)
- **Minimum fill guarantee:** When free shipping is unlocked, the fill extends at least `truckPercent + 10%` past the truck icon position to ensure the truck is fully covered by the green fill

### Text Above the Bar

#### Two text regions (left and right) above the bar:

**When NEITHER milestone is reached:**
- Left: `$X away from Free Shipping!` (X = shipping threshold - cart value)
- Right: `$Y away from Free Gift Item!` (Y = gift threshold - cart value)

**When FREE SHIPPING is reached but NOT free gift:**
- Left: `Free Shipping Unlocked!` (bold)
- Right: `$Y away from Free Gift Item!` (Y = gift threshold - cart value)

**When BOTH milestones reached (cart >= $200):**
- Left: `Free Shipping Unlocked!`
- Right: `Free Gift Item Unlocked!`

**UK Special Case:**
- Since UK always has free shipping, left text always shows `Free Shipping Unlocked!`
- Right text shows gift item progress as normal

### Text Styling
- Font family: `AktivGrotesk-Regular` (loaded via CDN TTF `@font-face`)
- Bold text: `AktivGrotesk-Medium`, `font-weight: 600`
- Left text (`.eg-shipping-text-left`): `10px`, color `#1C1B1B`
- Right text (`.eg-shipping-text-right`): `10px`, color `#1C1B1B`
- Amount values (`.eg-amount`): `AktivGrotesk-Medium`, `font-weight: 600`, `10px`, color `#333333`
- Progress bar CSS properties use `!important` to override Shopify theme styles; modal CSS largely omits `!important` (only `position`, `inset`, `z-index`, `isolation`, `display` on wrapper/overlay use it)

### Bar States (matching SVG designs)

#### State 1: Early progress (`shipping-progress-bar-1.svg`)
- Bar partially filled (proportional to cart value)
- Truck icon: stroke outline in `#54684E`, no checkmark
- Gift icon: stroke outline in `#54684E`, no checkmark
- Text: both "$X away from Free Shipping!" and "$Y away from Free Gift Item!" shown

#### State 2: Free shipping unlocked (`shipping-progress-bar-2.svg`)
- Bar filled past the truck icon position (~60% of bar)
- Truck icon: stroke in `white` (on filled section), white checkmark badge overlay
- Gift icon: still in `#54684E`, no checkmark
- Text: "Free Shipping Unlocked!" + remaining for gift item

#### State 3: Fully complete (`shipping-progress-bar-complete.svg`)
- Bar 100% filled in `#54684E`
- Truck icon: stroke in `white`, white checkmark badge
- Gift icon: stroke in `white`, white checkmark badge
- Text: "Free Shipping Unlocked!" + "Free Gift Item Unlocked!"
- **Triggers Feature 2 (modal) after 0.5s delay**

---

## Feature 2: Free Item Unlocked Modal

### Trigger Conditions
- Cart value **crosses** from below **$200** to at/above **$200** in local currency (USD/CAD/GBP) **during the current session**
- Modal appears **0.5 seconds** after the threshold is crossed
- Uses **edge detection** (transition-based) with **initial state seeding** — `egWasAboveThreshold` is pre-set to `true` on page load if the cart is already at $200+, so the modal only fires on an in-session crossing
- Triggered by cart update (item add/quantity change that pushes value over $200) or any XHR `/cart` response
- **NOT triggered** on page reload when the cart is already at $200+ (the initial state seed prevents this)

### Modal Design (from `pick-your-product.png`)

```
┌──────────────────────────────────┐
│                              [X] │  ← close button (top right)
│                                  │
│          [Gift Box Icon]         │  ← green gift icon (stroke style)
│                                  │
│     Free Item Unlocked           │  ← headline (bold, large)
│                                  │
│   You've just unlocked a free    │
│   item from our Clearance        │  ← sub-headline
│   section.                       │
│                                  │
│   Pick any item from the         │
│   Clearance collection and it    │  ← supporting text
│   will be free at checkout.      │
│                                  │
│  ┌────────────────────────────┐  │
│  │   Pick Your Free Item      │  │  ← Primary CTA (green button)
│  └────────────────────────────┘  │
│                                  │
│     Continue To Checkout         │  ← Secondary action (underlined text link)
│                                  │
└──────────────────────────────────┘
```

### Modal Content

| Element          | Content                                                                    |
| ---------------- | -------------------------------------------------------------------------- |
| Icon             | Gift box SVG icon (green `#54684E` stroke style, matching site design)     |
| Headline         | `Free Item Unlocked`                                                       |
| Sub-headline     | `You've just unlocked a free item from our Clearance section.`             |
| Supporting text  | `Pick any item from the Clearance collection and it will be free at checkout.` |
| Primary CTA      | `Pick Your Free Item` — links to `https://nominalx.com/collections/sale/women` |
| Secondary action | `Continue To Checkout` — closes modal and stays on current page            |
| Close button     | `X` button in top-right corner — closes modal                              |

### Modal Styling
- **Overlay:** Semi-transparent dark background covering the page
- **Modal card:** White background, rounded corners, centered on screen
- **Primary CTA button:** Green background (`#54684E` or matching site green), white text, full-width, rounded corners
- **Secondary action:** Dark text, underlined, centered below CTA
- **Gift icon:** Matches the stroke-style gift icon from the site's design system
- **Close button:** Light gray/dark `X` in top-right corner

### Modal DOM Structure (AB18 Wrapper Pattern)

The modal uses a **3-layer wrapper pattern** (proven in the AB18 test) to escape the slide cart's CSS stacking context. The slide cart (`#slidecarthq`) uses a CSS `transform` property, which creates a new stacking context — this traps any `position: fixed` children so they behave like `position: absolute` relative to the transformed ancestor, regardless of z-index.

**Solution:** Append the modal to `document.body` (outside the slide cart) using a wrapper element:

```
document.body
└── .eg-modal-wrap              ← outer wrapper (position: fixed, z-index: 2147483647, isolation: isolate)
    ├── .eg-modal-overlay       ← semi-transparent backdrop (position: fixed, inset: 0, z-index: 1)
    └── .eg-modal-card          ← content card (position: fixed, centered via translate, z-index: 2)
```

**Key CSS properties on `.eg-modal-wrap`:**
- `position: fixed !important; inset: 0 !important` — covers the entire viewport
- `z-index: 2147483647 !important` — maximum 32-bit integer, ensures it sits above all Shopify layers
- `isolation: isolate !important` — creates its own stacking context
- `display: none` by default → `display: block` when `.eg-modal-open` class is added
- `pointer-events: none` by default → `pointer-events: auto` when open

**Visibility toggling:** The modal DOM is **created fresh** each time `egShowModal()` is called and **removed from the DOM** on close (after a 300ms delay). The `.eg-modal-open` class toggles `display: block` for the brief lifespan of the element. There is no persistent modal element in the DOM.

**Close handling:** Uses `data-eg-modal-close` attribute on interactive elements (overlay, close button, secondary action) with event delegation via `closest("[data-eg-modal-close]")` on the wrapper's click handler. Also supports Escape key.

### Modal Behavior
- Appears with overlay on top of the mini cart (appended to `document.body` to escape slide cart stacking context)
- Clicking the overlay, `X` button, or "Continue To Checkout" closes the modal (via `data-eg-modal-close` attribute)
- Pressing Escape key closes the modal
- Clicking "Pick Your Free Item" navigates to the clearance collection URL
- **Re-triggerable within session:** Uses edge detection (`egWasAboveThreshold` flag) — modal shows when cart crosses from below $200 to at/above $200 during the session
- If user closes modal, decreases below $200, then increases back to $200 — modal **will** re-trigger
- On page reload with cart already at $200+ — modal **will NOT** show (initial state seeding sets `egWasAboveThreshold = true` before the first update)
- `egModalOpen` flag prevents duplicate modals while one is already visible
- **Debug helper:** In debug mode (`debug = 1`), `window.__AB25_showModal()` is exposed — resets the `egModalOpen` flag and forces the modal to show for testing

---

## Feature 3: Gift Box Progress Bar (V1 only — removed in V2)

### Purpose
A stepped progress bar at the top of the mini cart that tracks qualifying item count and rewards users with a "Limited Edition Ramadan Box" at 4+ items. **Visual only** — no auto-add to cart; the Nominal team handles fulfillment on the backend for qualifying orders.

> **Note:** This feature exists only in `ab25-variation.js` (V1). It was removed in `ab25-v2.js` (V2).

### Qualifying Item Count Logic
Reuse the existing logic from `gift-box-progress-bar.js`:
- Count items in `#slidecarthq .items .item`
- For each item: read title from `.main-top-left .title` and quantity from `.quantity-selector input[type='text']`
- **Exclude** products whose title contains (case-insensitive):
  - `chain extender`
  - `gift box`
  - `custom name necklace`
- Sum all qualifying item quantities

### Visual Design (from SVGs)

#### Layout: 4 Visual Boxes in a Row

```
┌─────────────────────────────────────────────────────────────────────┐
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────────────────┐   │
│  │ ✓ 1 item │ │  2 items │ │  3 items │ │ Limited Edition     │   │  ← 4 step boxes
│  │          │ │          │ │          │ │ Ramadan Box         │   │
│  └──────────┘ └──────────┘ └──────────┘ └─────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

#### Container Styling
- Background: `#0000000D` (black at ~5% opacity)
- Padding: `12px 8px 12px 12px` (asymmetric left/right)

#### Step Box Dimensions & Styling
- Each box: equal width (`flex: 1`, ~25% of container)
- Height: `32px` fixed
- **Rectangular** shape — no border-radius (sharp corners)
- **Last box** (step 4): same width but contains **text label** instead of number
  - Text: "Limited Edition" (line 1) + "Ramadan Box" (line 2)
  - Font size: `8px` (smaller than other steps' `10px`)
  - Font weight: `700` (bold) when active, `400` when inactive

#### Step States

**Empty/Inactive step:**
- Background: `white` (`#FFFFFF`)
- Border: `1px dashed rgba(28, 27, 27, 0.4)` — all sides except right (shared with next step)
- Last step includes `border-right` to close the row
- Text color: `#1C1B1B` (dark)
- No checkmark icon

**Filled/Active step (steps 1-3):**
- Background: `#54684E` (olive green)
- Border: `1px solid rgba(255, 255, 255, 0.04)` (nearly invisible)
- First active step: `1px solid #54684E`
- Text color: `white`
- Checkmark: CDN-hosted SVG image (`checkmark.svg`), 12x12px, positioned before the label text
- Checkmark source: `https://cdn.shopify.com/s/files/1/2556/8900/files/checkmark.svg?v=1770989422`

**Filled/Active step 4 (Limited Edition Ramadan Box):**
- Background: `#54684E` (olive green)
- Text color: `white`, font-weight: `700` (bold)
- **No checkmark icon** — only the text label is shown

**All 4 steps filled (complete state):**
- All boxes filled with `#54684E` (olive green) — NOT gold like the previous AB test
- Steps 1-3 have white checkmark images; step 4 has **no checkmark**
- The 4th box shows the text "Limited Edition Ramadan Box" in white bold

### Headline Text

**Not implemented** — The gift box bar has no headline text above the steps. Only the 4 step boxes are rendered.

### Step Labels

| Step | Label                        |
| ---- | ---------------------------- |
| 1    | `1 item`                     |
| 2    | `2 items`                    |
| 3    | `3 items`                    |
| 4    | `Limited Edition Ramadan Box` (two lines, bolder text) |

### Checkmark Icon
- CDN-hosted SVG image: `https://cdn.shopify.com/s/files/1/2556/8900/files/checkmark.svg?v=1770989422`
- Rendered as `<img>` tag, 12x12px
- White circle with green checkmark stroke (`#54684E`)
- Positioned at the start (left side) of each active step, before the label
- **Only shown on steps 1-3** — step 4 (Limited Edition Ramadan Box) has no checkmark

---

## Shared: Cart Change Detection

### XMLHttpRequest Override
Intercept all XHR requests. When a response URL includes `/cart`, trigger UI updates (matches `/cart`, `/cart/add.js`, `/cart/update.js`, `/cart/change.js`, etc.):

**V1:**
```
On cart change (/cart response):
  1. Update Gift Box Progress Bar (item count)
  2. Update Shipping + Free Gift Progress Bar (cart value)
  3. Check if $200 threshold crossed → trigger modal (Feature 2)
```

**V2:**
```
On cart change (/cart response):
  1. Update Shipping + Free Gift Progress Bar (cart value)
  2. Check if $200 threshold crossed → trigger modal (Feature 2)
```

### Update Sequence
After XHR `/cart` detection, a **300ms delay** (`setTimeout(egUpdateAll, 300)`) allows the DOM to settle before:

**V1:**
1. Read current qualifying item count from DOM
2. Read current cart subtotal from DOM
3. Update Gift Box Progress Bar UI
4. Update Shipping Progress Bar UI + text
5. If cart value crossed from below $200 to at/above $200 → wait 0.5s → show modal

**V2:**
1. Read current cart subtotal from DOM
2. Update Shipping Progress Bar UI + text
3. If cart value crossed from below $200 to at/above $200 → wait 0.5s → show modal

---

## CSS Implementation Notes

### Class Naming Convention
All classes prefixed with `eg-` to avoid conflicts (consistent with previous AB test):
- `eg-ab25-wrap` — outer wrapper for the entire test
- `eg-gift-progress` — gift box progress bar container (V1 only)
- `eg-gift-steps` — flexbox row of 4 step boxes (V1 only)
- `eg-gift-step` — individual step box (V1 only)
- `eg-gift-step-first` — first step (left edge) (V1 only)
- `eg-gift-step-last` — last step (right edge, "Limited Edition Ramadan Box") (V1 only)
- `eg-gift-step-active` — filled step state (green bg) (V1 only)
- `eg-gift-step-check` — checkmark image container (steps 1-3 only) (V1 only)
- `eg-gift-step-label` — text label inside steps 1-3 (V1 only)
- `eg-gift-step-last-text` — text label inside step 4 (8px, bold when active) (V1 only)
- `eg-shipping-bar` — shipping progress bar container
- `eg-shipping-fill` — the filled portion of the shipping bar
- `eg-shipping-text` — text area above shipping bar
- `eg-shipping-text-left` — left text (shipping status, 12px)
- `eg-shipping-text-right` — right text (gift status, 10px)
- `eg-shipping-track` — the track/rail of the progress bar
- `eg-shipping-truck` — truck icon
- `eg-shipping-gift` — gift icon
- `eg-shipping-icon-badge` — checkmark badge overlay on icons (`display: none` by default)
- `eg-visible` — toggled on `eg-shipping-icon-badge` to show the checkmark badge (`display: block`)
- `eg-modal-wrap` — outer modal wrapper (appended to `document.body`, escapes slide cart stacking context)
- `eg-modal-open` — active state class on `eg-modal-wrap` (toggles `display: block` + `pointer-events: auto`)
- `eg-modal-overlay` — modal backdrop (sibling of card, inside wrapper)
- `eg-modal-card` — modal content card (sibling of overlay, inside wrapper)
- `eg-modal-close` — close button
- `eg-modal-cta` — primary CTA button
- `eg-modal-secondary` — secondary action link

### Key Colors

| Token           | Value      | Usage                                         |
| --------------- | ---------- | --------------------------------------------- |
| Primary green   | `#54684E`  | Bar fill, active steps, CTA button, icons     |
| Background      | `#F4F4F4`  | Shipping bar container background             |
| Text dark       | `#1C1B1B`  | Primary text, inactive step text              |
| Text secondary  | `#333333`  | Secondary text, amounts                       |
| White           | `#FFFFFF`  | Step backgrounds, text on active, checkmarks  |
| Border inactive | `#1C1B1B` 40% | Dashed borders on inactive steps/bar       |
| Overlay         | `rgba(0,0,0,0.5)` | Modal backdrop                        |

### CSS Transitions
- Gift box step active state: `transition: background 0.4s ease` (V1 only)
- Shipping bar fill: `transition: width 0.4s ease`
- Modal CTA button: `transition: opacity 0.2s` (hover reduces to `opacity: 0.9`)

### Responsive Behavior
- The mini cart is already responsive (slide-out panel)
- Progress bar(s) should be **full-width** within the cart panel
- Gift box steps: flexbox with equal width distribution (V1 only)
- Shipping bar: relative positioning for icons and fill
- Modal: centered, `max-width: 360px`, `width: 90%`
- Text should wrap properly on narrow screens

#### `@media (max-width: 380px)` breakpoint:
- Gift box container padding: `12px 8px` (V1 only)
- Checkmark images: `10x10px` (down from 12x12px) (V1 only)
- Step 4 text: `7px` (down from 8px) (V1 only)
- Step labels remain `10px` (V1 only)
- Shipping text sizes remain `10px`

---

## Implementation Checklist

### Phase 1: Setup & Infrastructure
- [x] Create IIFE wrapper with try/catch
- [x] Implement `waitForElement()` helper
- [x] Implement country/currency detection using Shopify variables
- [x] Implement cart value reader (parse subtotal from DOM)
- [x] Implement qualifying item counter (reuse existing logic) — V1 only
- [x] Set up `XMLHttpRequest.prototype.send` override
- [x] Add body class `EG-AB25-MINICART`

### Phase 2: Gift Box Progress Bar (Feature 3) — V1 only
- [x] Create HTML template for 4-step progress bar
- [x] Style inactive steps (rectangular, `1px dashed rgba(28,27,27,0.4)` border, white bg)
- [x] Style active steps (green fill, white text, CDN checkmark image)
- [x] Style the 4th step with two-line text label (8px, bold 700 when active)
- [x] Skip checkmark on step 4 (Limited Edition Ramadan Box)
- [x] Implement step fill/unfill logic on cart change
- [x] Insert after `.slidecarthq > .announcements`

### Phase 3: Shipping + Free Gift Progress Bar (Feature 1)
- [x] Create HTML template for bar + text + icons
- [x] Style the bar container (#F4F4F4 bg, rounded)
- [x] Style the fill (green, rounded left)
- [x] Create/embed truck and gift SVG icons
- [x] Implement checkmark badge overlay
- [x] Calculate fill width based on cart value vs thresholds
- [x] Implement text above bar (country-specific, dynamic)
- [x] Handle UK special case (always free shipping)
- [x] Insert below the gift box progress bar

### Phase 4: Free Item Modal (Feature 2)
- [x] Create modal HTML (overlay + card)
- [x] Style modal (centered, white card, green CTA)
- [x] Create gift box icon for modal header
- [x] Implement $200 threshold detection
- [x] Implement 0.5s delay trigger
- [x] Implement edge-detection trigger (re-triggerable on every $200 crossing)
- [x] Wire up close button, overlay click, CTA navigation
- [x] Wire up "Continue To Checkout" secondary action

### Phase 5: Integration & Testing
- [x] Test with 0 items in cart
- [x] Test with 1, 2, 3, 4+ qualifying items (gift box bar)
- [x] Test with excluded products (chain extender, gift box, custom name necklace)
- [x] Test cart value below shipping threshold
- [x] Test cart value between shipping and gift thresholds
- [x] Test cart value at/above $200 (modal trigger)
- [x] Test modal re-triggers on every $200 crossing (decrease then increase back)
- [x] Test USD, CAD, GBP currency detection
- [x] Test UK free shipping special case
- [x] Test adding/removing items (dynamic updates)
- [x] Test on mobile and desktop viewports
- [x] Verify no conflicts with existing slide cart functionality

---

## Reference Files

| File                              | Purpose                                           |
| --------------------------------- | ------------------------------------------------- |
| `ab25-variation.js`               | V1 implementation — all 3 features                 |
| `ab25-v2.js`                      | V2 implementation — shipping bar + modal only      |
| `hypothesis`                      | Full test specification and business rules         |
| `gift-box-progress-bar.js`        | Previous AB test code — patterns and logic to reuse |
| `local html`                      | Current mini cart HTML structure                   |
| `full html`                       | Full page HTML for context                         |
| `css figma`                       | Figma CSS export for styling reference             |
| `box-progress-bar-0.svg`          | Gift box bar — 0 items (all empty) (V1 only)       |
| `box-progress-bar-1.svg`          | Gift box bar — 1 item filled (V1 only)             |
| `box-progress-bar-2.svg`          | Gift box bar — 2 items filled (V1 only)            |
| `box-progress-bar-3.svg`          | Gift box bar — 3 items filled (V1 only)            |
| `box-progress-bar-4.svg`          | Gift box bar — all 4 filled (complete) (V1 only)   |
| `shipping-progress-bar-1.svg`     | Shipping bar — early progress                      |
| `shipping-progress-bar-2.svg`     | Shipping bar — free shipping unlocked              |
| `shipping-progress-bar-complete.svg` | Shipping bar — fully complete                   |
| `pick-your-product.png`           | Modal design — "Free Item Unlocked"                |
| `mobile-preview.png`              | Mobile cart preview                                |
| `desktop-preview.png`             | Desktop cart preview                               |
| `modal-pick-your-product.svg`     | Modal SVG design file                              |

---

## Key Technical Decisions

1. **Single IIFE** — V1: all 3 features in one script; V2: 2 features (gift box bar removed)
2. **Shopify vars for currency** — `Shopify.currency.active` for reliable country detection
3. **$200 in local currency** — The free gift threshold is $200 in whatever currency the user is browsing in
4. **Visual-only gift box** — No auto-add to cart; Nominal team handles fulfillment for 4+ item orders (V1 only)
5. **Edge-detection modal with initial state seeding** — Uses `egWasAboveThreshold` flag for transition-based triggering (below → above $200). On init, the flag is pre-seeded to `true` if the cart is already at $200+, so the modal only fires on in-session crossings (not on page reload with an existing $200+ cart)
6. **XHR override** — Same pattern as previous test for detecting cart changes
7. **Bars in shared wrapper** — V1: both bars are children of a single `.eg-ab25-wrap` container; V2: shipping bar only
8. **4 visual boxes** — 3 item-count steps + 1 text reward step (V1 only)
9. **All steps green (#54684E)** — No gold color on completion (V1 only)
10. **0.5s delay** — Modal appears 500ms after cart crosses $200 threshold
11. **`!important` on progress bar CSS** — Required to override Shopify theme's high-specificity global styles (modal CSS largely omits `!important`)
12. **Rectangular gift box steps** — No border-radius (V1 only)
13. **No checkmark on step 4** — The "Limited Edition Ramadan Box" step shows only text (V1 only)
14. **CDN checkmark image** — Steps 1-3 use `<img>` tag referencing Shopify CDN SVG (V1 only)
15. **Font stack** — V1: `"Instrument Sans"` for gift box step labels + `AktivGrotesk` for shipping text; V2: `AktivGrotesk` only
16. **Checkmark badge redesign** — Icon milestone badges use 14x14px green circles (`#54684E` fill, white border, white checkmark stroke) instead of small white circles, positioned `top: -6px; right: -6px`
17. **Minimum fill overshoot** — When shipping is unlocked, the bar fill is guaranteed to extend at least `truckPercent + 10%` so the truck icon is fully covered by the green fill area
18. **AB18 wrapper pattern for modal** — The slide cart (`#slidecarthq`) uses a CSS `transform` that creates a new stacking context, trapping `position: fixed` children. The modal is created fresh each time and appended directly to `document.body` using a 3-layer wrapper pattern (`.eg-modal-wrap` → `.eg-modal-overlay` + `.eg-modal-card`) with `z-index: 2147483647` and `isolation: isolate`. On close, the DOM element is removed after 300ms
19. **No gift box headline** — The gift box progress bar has no headline text above the steps (V1 only)
20. **300ms XHR update delay** — After detecting a `/cart` XHR response, updates are delayed 300ms to allow the DOM to settle
21. **Broad XHR matching** — The interceptor matches any URL containing `/cart` (not just `/cart.js`), catching `/cart/add.js`, `/cart/update.js`, `/cart/change.js`, etc.
22. **Debug helper for modal testing** — `window.__AB25_showModal()` resets the `egModalOpen` flag and forces the modal to display, useful for QA testing
23. **V2 created** — Stripped-down version removing the Gift Box Progress Bar (Feature 3) to test shipping bar + modal independently
