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

---

## Hypothesis

If we add an automatic "Free Item Unlocked" popup that appears once the cart reaches $200, send users to the clearance collection to choose their free item, keep a free shipping progress bar sharing the same bar when users reach the free shipping threshold, and create a custom gift box progress bar — we expect to increase average order value and final conversion rate.

---

## Architecture Overview

The test is a **single IIFE** injected via Varify that manages **3 independent features** in the mini cart:

```
IIFE
├── Feature 1: Shipping + Free Gift Progress Bar (value-based, single bar)
├── Feature 2: Free Item Unlocked Modal (triggered at $200)
└── Feature 3: Gift Box Progress Bar (item-count-based, 4 visual steps)
```

### Shared Infrastructure
- `waitForElement()` — polls DOM for selector readiness
- `XMLHttpRequest.prototype.send` override — detects cart AJAX changes (`/cart.js`)
- Country/currency detection via `Shopify.currency.active` (or equivalent Shopify window variables)
- Cart value calculation from mini cart DOM
- Qualifying item count from mini cart DOM (reuses existing logic)

### Body Class
Add `EG-AB25-MINICART` to `document.body` when the test initializes (replaces previous `EG-AB16-MINICART`).

### Insertion Points
Both progress bars are inserted inside `.slidecarthq`, after `.slidecarthq > .announcements`:
1. **Gift Box Progress Bar** — inserted first (appears at top)
2. **Shipping + Free Gift Progress Bar** — inserted second (appears below gift box bar)

Both bars are kept **separate** as stated in the hypothesis.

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

- **Bar background:** White with dashed border (`#1C1B1B` 40% opacity, `stroke-dasharray: 2 2`)
- **Bar fill:** `#54684E` (olive green), rounded left side (`border-radius: 12px`)
- **Bar height:** 24px, `border-radius: 12px` (pill shape)
- **Overall container background:** `#F4F4F4`
- **Container height:** ~70px (includes text + bar)

#### Icons
- **Truck icon (left end of bar):** Delivery truck SVG stroke icon, color `#54684E` when not achieved, `white` when on filled section
- **Gift icon (right end of bar):** Gift box SVG stroke icon, color `#54684E` when not achieved, `white` when fully complete
- **Checkmark badge:** Green circle (14x14px, `#54684E` fill) with white border and white checkmark stroke inside — appears on top-right of each icon when its milestone is reached

#### Bar Fill Progression
The bar fills proportionally based on cart value relative to the **higher threshold** ($200):
- `fill width = min((cartValue / freeGiftThreshold) * 100, 100)%`
- The truck icon position is at approximately `(shippingThreshold / giftThreshold) * 100%` of the bar
- **Minimum fill guarantee:** When free shipping is unlocked, the fill extends at least `truckPercent + 10%` past the truck icon position to ensure the truck is fully covered by the green fill

### Text Above the Bar

#### Two text regions (left and right) above the bar:

**When NEITHER milestone is reached:**
- Left: `$X till Free Shipping!` (X = shipping threshold - cart value)
- Right: `Add $Y to get your Free Gift Item!` (Y = gift threshold - cart value)

**When FREE SHIPPING is reached but NOT free gift:**
- Left: `Free Shipping Unlocked!` (with checkmark styling)
- Right: `Add $Y to get your Free Gift Item!` (Y = gift threshold - cart value)

**When BOTH milestones reached (cart >= $200):**
- Left: `Free Shipping Unlocked!`
- Right: `Free Gift Item Unlocked!`

**UK Special Case:**
- Since UK always has free shipping, left text always shows `Free Shipping Unlocked!`
- Right text shows gift item progress as normal

### Text Styling
- Font family: `AktivGrotesk-Regular` (loaded via CDN TTF `@font-face`)
- Bold text: `AktivGrotesk-Medium`, `font-weight: 600`
- Left text (`.eg-shipping-text-left`): `12px`, color `#1C1B1B`
- Right text (`.eg-shipping-text-right`): `10px`, color `#1C1B1B`
- Amount values (`.eg-amount`): `AktivGrotesk-Medium`, `font-weight: 600`, `10px`, color `#333333`
- All CSS properties use `!important` to override Shopify theme styles

### Bar States (matching SVG designs)

#### State 1: Early progress (`shipping-progress-bar-1.svg`)
- Bar partially filled (proportional to cart value)
- Truck icon: stroke outline in `#54684E`, no checkmark
- Gift icon: stroke outline in `#54684E`, no checkmark
- Text: both "till Free Shipping" and "Add $X to get Free Gift Item" shown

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
- Cart value **crosses** from below **$200** to at/above **$200** in local currency (USD/CAD/GBP)
- Modal appears **0.5 seconds** after the threshold is crossed
- Uses **edge detection** (transition-based), not a one-time session flag — the modal re-triggers every time the cart crosses the $200 boundary
- Triggered by cart update (item add/quantity change that pushes value over $200), page reload with cart already at $200+, or any XHR `/cart` response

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

**Visibility toggling:** Uses `display: none` / `display: block` via the `.eg-modal-open` class (not opacity transitions), ensuring the modal is fully removed from the layout when hidden.

**Close handling:** Uses `data-eg-modal-close` attribute on interactive elements (overlay, close button, secondary action) with event delegation via `closest("[data-eg-modal-close]")` on the wrapper's click handler. Also supports Escape key.

### Modal Behavior
- Appears with overlay on top of the mini cart (appended to `document.body` to escape slide cart stacking context)
- Clicking the overlay, `X` button, or "Continue To Checkout" closes the modal (via `data-eg-modal-close` attribute)
- Pressing Escape key closes the modal
- Clicking "Pick Your Free Item" navigates to the clearance collection URL
- **Re-triggerable:** Uses edge detection (`egWasAboveThreshold` flag) — modal shows every time cart crosses from below $200 to at/above $200
- If user closes modal, decreases below $200, then increases back to $200 — modal **will** re-trigger
- On page reload with cart already at $200+ — modal **will** show (since `egWasAboveThreshold` starts as `false`)
- `egModalOpen` flag prevents duplicate modals while one is already visible
- **Debug helper:** In debug mode (`debug = 1`), `window.__AB25_showModal()` is exposed — resets the `egModalOpen` flag and forces the modal to show for testing

---

## Feature 3: Gift Box Progress Bar

### Purpose
A stepped progress bar at the top of the mini cart that tracks qualifying item count and rewards users with a "Limited Edition Ramadan Box" at 4+ items. **Visual only** — no auto-add to cart; the Nominal team handles fulfillment on the backend for qualifying orders.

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
│  Add X more items to get your Limited Edition Box!                  │  ← headline
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────────────────┐   │
│  │ ✓ 1 item │ │  2 items │ │  3 items │ │ Limited Edition     │   │  ← 4 step boxes
│  │          │ │          │ │          │ │ Ramadan Box         │   │
│  └──────────┘ └──────────┘ └──────────┘ └─────────────────────┘   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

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

| State         | Headline Copy                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------- |
| 0 items       | `Add 4 items to get your Limited Edition Box!`                                                  |
| 1 item        | `Add 3 more items to get your Limited Edition Box!`                                             |
| 2 items       | `Add 2 more items to get your Limited Edition Box!`                                             |
| 3 items       | `Add 1 more item to get your Limited Edition Box!`                                              |
| 4+ items      | `You'll receive the Limited Edition Box!`                                                       |

- "X more items" and "Limited Edition Box!" should be highlighted/bold (use `<strong>` with highlight class)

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
Intercept all XHR requests. When a response URL includes `/cart.js`, trigger UI updates for all three features:

```
On cart change (/cart.js response):
  1. Update Gift Box Progress Bar (item count)
  2. Update Shipping + Free Gift Progress Bar (cart value)
  3. Check if $200 threshold crossed → trigger modal (Feature 2)
```

### Update Sequence
1. Read current qualifying item count from DOM
2. Read current cart subtotal from DOM
3. Update Gift Box Progress Bar UI
4. Update Shipping Progress Bar UI + text
5. If cart value crossed from below $200 to at/above $200 → wait 0.5s → show modal

---

## CSS Implementation Notes

### Class Naming Convention
All classes prefixed with `eg-` to avoid conflicts (consistent with previous AB test):
- `eg-ab25-wrap` — outer wrapper for the entire test
- `eg-gift-progress` — gift box progress bar container
- `eg-gift-steps` — flexbox row of 4 step boxes
- `eg-gift-step` — individual step box
- `eg-gift-step-first` — first step (left edge)
- `eg-gift-step-last` — last step (right edge, "Limited Edition Ramadan Box")
- `eg-gift-step-active` — filled step state (green bg)
- `eg-gift-step-check` — checkmark image container (steps 1-3 only)
- `eg-gift-step-label` — text label inside steps 1-3
- `eg-gift-step-last-text` — text label inside step 4 (8px, bold when active)
- `eg-shipping-bar` — shipping progress bar container
- `eg-shipping-fill` — the filled portion of the shipping bar
- `eg-shipping-text` — text area above shipping bar
- `eg-shipping-text-left` — left text (shipping status, 12px)
- `eg-shipping-text-right` — right text (gift status, 10px)
- `eg-shipping-track` — the track/rail of the progress bar
- `eg-shipping-truck` — truck icon
- `eg-shipping-gift` — gift icon
- `eg-shipping-icon-badge` — checkmark badge overlay on icons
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

### Responsive Behavior
- The mini cart is already responsive (slide-out panel)
- Both progress bars should be **full-width** within the cart panel
- Gift box steps: flexbox with equal width distribution
- Shipping bar: relative positioning for icons and fill
- Modal: centered, max-width ~90% on mobile, fixed width on desktop
- Text should wrap properly on narrow screens

---

## Implementation Checklist

### Phase 1: Setup & Infrastructure
- [x] Create IIFE wrapper with try/catch
- [x] Implement `waitForElement()` helper
- [x] Implement country/currency detection using Shopify variables
- [x] Implement cart value reader (parse subtotal from DOM)
- [x] Implement qualifying item counter (reuse existing logic)
- [x] Set up `XMLHttpRequest.prototype.send` override
- [x] Add body class `EG-AB25-MINICART`

### Phase 2: Gift Box Progress Bar (Feature 3)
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
| `hypothesis`                      | Full test specification and business rules         |
| `gift-box-progress-bar.js`        | Previous AB test code — patterns and logic to reuse |
| `local html`                      | Current mini cart HTML structure                   |
| `full html`                       | Full page HTML for context                         |
| `css figma`                       | Figma CSS export for styling reference             |
| `box-progress-bar-0.svg`          | Gift box bar — 0 items (all empty)                 |
| `box-progress-bar-1.svg`          | Gift box bar — 1 item filled                       |
| `box-progress-bar-2.svg`          | Gift box bar — 2 items filled                      |
| `box-progress-bar-3.svg`          | Gift box bar — 3 items filled                      |
| `box-progress-bar-4.svg`          | Gift box bar — all 4 filled (complete)             |
| `shipping-progress-bar-1.svg`     | Shipping bar — early progress                      |
| `shipping-progress-bar-2.svg`     | Shipping bar — free shipping unlocked              |
| `shipping-progress-bar-complete.svg` | Shipping bar — fully complete                   |
| `pick-your-product.png`           | Modal design — "Free Item Unlocked"                |
| `mobile-preview.png`              | Mobile cart preview                                |
| `desktop-preview.png`             | Desktop cart preview                               |
| `modal-pick-your-product.svg`     | Modal SVG design file                              |

---

## Key Technical Decisions

1. **Single IIFE** — All 3 features in one script for simplicity and shared infrastructure
2. **Shopify vars for currency** — `Shopify.currency.active` for reliable country detection
3. **$200 in local currency** — The free gift threshold is $200 in whatever currency the user is browsing in
4. **Visual-only gift box** — No auto-add to cart; Nominal team handles fulfillment for 4+ item orders
5. **Edge-detection modal** — Uses `egWasAboveThreshold` flag for transition-based triggering (below → above $200). Modal re-triggers every time the cart crosses the threshold, including on page reload
6. **XHR override** — Same pattern as previous test for detecting cart changes
7. **Separate bars** — Shipping bar and gift box bar are independent UI components
8. **4 visual boxes** — 3 item-count steps + 1 text reward step (matches SVG designs)
9. **All steps green (#54684E)** — No gold color on completion (changed from previous test)
10. **0.5s delay** — Modal appears 500ms after cart crosses $200 threshold
11. **`!important` on all CSS** — Required to override Shopify theme's high-specificity global styles
12. **Rectangular gift box steps** — No border-radius (matches Figma mockups), unlike previous AB16 pill shape
13. **No checkmark on step 4** — The "Limited Edition Ramadan Box" step shows only text (bold 700 when active), no checkmark icon
14. **CDN checkmark image** — Steps 1-3 use `<img>` tag referencing Shopify CDN SVG (`checkmark.svg`) instead of inline SVG
15. **Font stack** — `"Instrument Sans"` for gift box step labels, `AktivGrotesk-Regular`/`AktivGrotesk-Medium` for shipping text (loaded via `@font-face` TTF from Shopify CDN)
16. **Checkmark badge redesign** — Icon milestone badges use 14x14px green circles (`#54684E` fill, white border, white checkmark stroke) instead of small white circles, positioned `top: -6px; right: -6px`
17. **Minimum fill overshoot** — When shipping is unlocked, the bar fill is guaranteed to extend at least `truckPercent + 10%` so the truck icon is fully covered by the green fill area
18. **AB18 wrapper pattern for modal** — The slide cart (`#slidecarthq`) uses a CSS `transform` that creates a new stacking context, trapping `position: fixed` children. The modal uses a 3-layer wrapper pattern (`.eg-modal-wrap` → `.eg-modal-overlay` + `.eg-modal-card`) appended directly to `document.body` with `z-index: 2147483647`, `isolation: isolate`, and `display:none`/`display:block` toggling to reliably appear above all Shopify layers
19. **Debug helper for modal testing** — `window.__AB25_showModal()` resets the `egModalOpen` flag and forces the modal to display, useful for QA testing
