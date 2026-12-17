# Bramble — Visual & UI System Guide

**Version 1.0 · 4 December 2026 · Working implementation guide**

## 1. Brand foundation

**Brand:** Bramble  
**Tagline:** A safer space to grow.  
**Core idea:** thoughtful technology that helps families build safer, healthier and more intentional digital lives.

The supplied showcase board is the visual reference for this guide. The identity uses a family-growth symbol, a lowercase geometric wordmark and a restrained natural palette. The symbol should be used consistently; do not redraw it casually or substitute generic leaves, shields or cartoon mascots.

### Personality
- Warm, intelligent and quietly confident.
- Protective, never authoritarian.
- Friendly, never childish.
- Premium and calm, never sterile.
- Clear and supportive, never alarmist.

### One identity, two experiences
Parent and child products share the same Bramble identity and design tokens. Their information density and interaction patterns differ:
- **Parent Command Centre:** structured, analytical, calm, efficient.
- **Bramble Kids:** welcoming, simple, encouraging, age-appropriate.

## 2. Logo and brand assets

### Primary lockup
Use the symbol + lowercase `bramble` wordmark + tagline for brand introductions, landing pages and documents. Use symbol + wordmark without tagline in compact headers.

### Symbol
Use standalone symbol for app icon, favicon, loading mark and compact navigation. Preserve clear space equal to at least 20% of symbol width. Do not stretch, rotate, outline, add shadows or place over busy imagery.

### Approved variants
- Forest symbol/wordmark on ivory or warm-white.
- Ivory symbol/wordmark on forest/dark green.
- Sage symbol only for secondary illustration accents.
- App icon: forest rounded square with ivory symbol.

### Clear space and minimum size
- Keep at least 0.25× symbol width clear on all sides.
- Primary lockup: avoid below 220 px wide digitally.
- Symbol: 24 px minimum; at 16 px use favicon-specific simplified rendering.
- Do not place tagline below 320 px total lockup width.

### Do not
- Change the relative scale of the heads, arms or central stem.
- Add gradients to the master mark unless a dedicated campaign variant is approved.
- Use the accent lime as the dominant logo colour.
- Place the logo inside an extra badge/container unless the app-icon format requires it.

## 3. Colour system

| Token | Hex | Primary use |
|---|---|---|
| Forest Green | `#20392E` | Brand anchor, primary actions, navigation |
| Sage Green | `#9EAF91` | Secondary surfaces, supporting graphics |
| Ivory | `#F4F1E8` | Warm canvas and brand backgrounds |
| Charcoal | `#242824` | Main text and dark neutral |
| Accent Green | `#A7D129` | Small moments of emphasis, progress, child rewards |
| Soft Moss | `#C7D2B7` | Soft backgrounds, selected states |
| Stone | `#DCDDD3` | Borders, dividers, neutral fills |
| Muted Text | `#536B5E` | Secondary text on light surfaces |

### Usage proportions
A practical starting ratio: 60% warm whites/ivory, 30% forest/charcoal/sage surfaces, 10% accent and supporting colours. Do not force this ratio on data-heavy screens.

### Contrast and semantic colours
Sage and lime are not default text colours on ivory. Use forest/charcoal for text. Use semantic red/amber/green/blue sparingly and always pair colour with a label or icon. Check WCAG 2.2 AA contrast for text and controls before release.

## 4. Typography

**Primary typeface: Manrope.** Use a single family across web and Android for cohesion. The logo wordmark in the reference has custom-like geometric proportions; the supplied SVG is live text and will depend on Manrope availability. If exact logo fidelity is required, convert the approved master wordmark to outlined paths in a vector editor.

| Role | Weight | Suggested size |
|---|---:|---:|
| Display | 650–700 | 40–56 px |
| Page title | 650–700 | 28–36 px |
| Section heading | 600–650 | 20–24 px |
| Card heading | 600 | 16–18 px |
| Body | 400–500 | 14–16 px |
| Supporting | 400–500 | 12–13 px |
| Button/label | 600 | 13–15 px |

Use sentence case. Keep line lengths comfortable. Avoid excessive letter spacing in UI; the tagline may use wider tracking as a brand treatment.

## 5. UI feel and layout

### Overall direction
A calm, editorial interface with clear hierarchy, generous spacing, soft surfaces and purposeful data visualisation. Avoid over-rounded “toy app” styling, heavy glassmorphism, neon gradients and dense admin templates.

### Shape language
- Cards: 16–20 px radius.
- Inputs/buttons: 10–12 px radius.
- Pills: reserved for status/filter chips, not every control.
- Borders: subtle stone; use elevation only where it clarifies hierarchy.
- Shadows: soft and low contrast; avoid floating everything.

### Spacing
Use a 4 px base grid. Standard spacing steps: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px.

### Parent desktop layout
- Left navigation rail/sidebar with family switcher and clear active state.
- Top bar for page context, alerts and profile.
- Main content max width around 1440 px.
- Dashboard grid with one primary overview area and supporting cards.
- Keep critical controls visible; use detail pages/drawers for advanced configuration.

### Parent mobile
- Compact top bar and bottom navigation for primary areas.
- Convert wide tables into cards or horizontally scrollable data views only when necessary.
- Keep pairing QR and critical actions accessible.
- Avoid desktop sidebar compressed into a tiny strip.

### Child Android layout
- One obvious primary action per screen.
- Large readable touch targets (minimum 48 dp).
- Bottom navigation for Home, Videos, Browser and Apps; device/time controls available from Home/profile.
- Use friendly illustrations sparingly; no childish mascots required.
- Show remaining time and next boundary in a calm, non-shaming way.
- Requests should be easy to find and never feel like punishment.

## 6. Product screen direction

### Parent Command Centre
**Home:** family overview, child/device cards, current screen-time status, pending requests, recent alerts, sync health.  
**Videos:** approved creators and videos, source labels, review queue, categories, external app permissions clearly separated.  
**Browser:** allow/block rules, safe-search state, website requests, schedules.  
**Apps:** installed inventory, app permissions, per-app limits, pending requests.  
**Screen time:** daily schedule, per-app limits, bedtime, warnings, usage summaries.  
**Devices:** pairing, capability status, last sync, permissions, revoke/re-pair.  
**Settings:** family, privacy, notifications, account and recovery.

Do not show a green “Protected” status when a device is offline or a policy is only pending. Use states: Synced, Pending sync, Partially applied, Permission needed, Offline, Unsupported.

### Bramble Kids
**Home:** today's time, next break/bedtime, Continue watching, approved categories, quick links.  
**Videos:** curated feed/search, source attribution, approved creator pages, requests.  
**Browser:** address/search, tabs, bookmarks, history and clear blocked-page explanations.  
**Apps:** parent-approved apps and clear time/access states.  
**Requests:** status, parent response and simple reason.  
**Rest state:** supportive message, remaining wait or next available time, parent extension option if permitted.

## 7. Component system

Build a small reusable component library before creating many screens.

### Foundations
`Button`, `IconButton`, `TextField`, `SearchField`, `Select`, `Switch`, `Checkbox`, `RadioGroup`, `Slider`, `Tabs`, `Dialog`, `Drawer`, `Popover`, `Tooltip`, `Toast`, `Badge`, `Avatar`, `Card`, `Separator`, `Skeleton`, `EmptyState`, `ErrorState`.

### Bramble domain components
`ChildProfileCard`, `DeviceStatusCard`, `ScreenTimeRing`, `TimeLimitEditor`, `PolicyStatus`, `ApprovalRequestCard`, `ContentApprovalRow`, `CreatorCard`, `AppPermissionRow`, `WebsiteRuleRow`, `PairingCodePanel`, `SyncStatusBanner`, `RestScreen`.

Domain components should display real API states; do not hardcode demo status into reusable UI.

## 8. UI libraries and implementation stack

### Web Command Centre — recommended
| Need | Library | Reason |
|---|---|---|
| App framework | Next.js + React + TypeScript | Routing, server/client separation, maintainable app |
| Styling | Tailwind CSS | Token-driven styling and responsive layout |
| Accessible primitives | shadcn/ui + Radix UI | Composable accessible foundations, fully brandable |
| Icons | Lucide React | Consistent outline icon family |
| Motion | Motion (formerly Framer Motion) | Restrained transitions and feedback |
| Server state | TanStack Query | Fetching, cache and mutation lifecycle |
| Forms | React Hook Form + Zod | Typed validation and predictable forms |
| Charts | Recharts | Screen-time and usage summaries |
| Toasts | Sonner | Lightweight feedback |
| Dates | date-fns | Schedule/date formatting |

### Android Child App — recommended
| Need | Library | Reason |
|---|---|---|
| UI | Kotlin + Jetpack Compose | Native Android experience |
| Components | Material 3 | Accessible component baseline, themed to Bramble |
| Navigation | Navigation Compose | Native screen navigation |
| Local database | Room | Reliable offline policy and catalogue cache |
| Background work | WorkManager | Deferrable sync and maintenance |
| Preferences | DataStore | Small settings/preferences |
| Images | Coil | Efficient image loading |
| Serialization | Kotlinx Serialization | Typed network/local models |

### Supabase
Use Supabase Auth, PostgreSQL, Row Level Security and Realtime as described in the product architecture. The UI libraries do not replace backend authorisation or device enforcement.

### Library discipline
Do not add libraries because they look impressive. Pin versions, check compatibility, avoid duplicate component systems and keep security-sensitive logic outside presentation components. Validate licensing and maintenance before adoption.

## 9. Iconography and illustration

Use **Lucide** consistently:
- 1.75–2 px stroke at 24 px.
- Rounded caps/joins.
- Default icon size 20–24 px.
- Use filled icons only for selected navigation or status emphasis.
- Do not mix emoji, random SVG packs and multiple outline styles in parent UI.

Suggested icon mapping:
- Home: `house`
- Videos: `play-square`
- Browser: `globe`
- Apps: `grid-2x2`
- Screen time: `timer`
- Devices: `smartphone`
- Family: `users`
- Requests: `inbox`
- Settings: `settings`
- Protection state: `shield-check` (supporting icon only; not a logo substitute)
- Sync: `refresh-cw`
- Offline: `cloud-off`
- Approval: `check-circle-2`
- Blocked: `ban`
- Help: `circle-help`

## 10. Motion and feedback

Motion should communicate state, not decorate:
- 140–220 ms for hover/press and small transitions.
- 200–300 ms for drawers/dialogs and panel changes.
- Gentle progress transitions; no bouncing or confetti for safety controls.
- Use branching/growth-inspired motion only in onboarding or positive milestones.
- Respect reduced-motion settings.
- Every action needs immediate local feedback and a clear final server/device state.

## 11. Accessibility and child-centred interaction

- WCAG 2.2 AA target for web.
- Minimum 48 dp Android touch targets.
- Keyboard navigation and visible focus.
- Screen-reader labels for icon-only controls.
- Never communicate status by colour alone.
- Clear language, short sentences and explanations for restrictions.
- Avoid shame-based language such as “bad choice” or “you are blocked”.
- Parent settings must explain what is enforced on the actual device mode.
- Show children what data is shared with parents.

## 12. Design-to-build workflow

1. Build foundations/tokens.
2. Build navigation and responsive shells.
3. Build primitive components.
4. Build domain components with typed states.
5. Implement one complete vertical slice (e.g. pairing or screen-time policy).
6. Connect backend and Android acknowledgement.
7. Test light/dark, mobile/desktop, keyboard, screen reader and real devices.
8. Only then expand to more screens.

## 13. Asset inventory

The accompanying `assets/` directory contains SVG logo variants, app icon, favicon, JSON/CSS tokens and a Tailwind theme starter. The original supplied showcase board is included as a reference image in the ZIP. These are initial production assets; review the reconstructed vector geometry against the approved source board before release.

## 14. Release checklist

- [ ] Logo geometry checked against approved artwork.
- [ ] Wordmark outlined for production if exact typography is required.
- [ ] Manrope loaded and tested on web and Android.
- [ ] Colour contrast verified for every interactive state.
- [ ] Light and dark themes tested.
- [ ] Parent and child navigation tested at target sizes.
- [ ] Every icon follows Lucide sizing/stroke.
- [ ] Reduced motion and screen-reader labels verified.
- [ ] No placeholder data or dead controls.
- [ ] Every status reflects backend/device acknowledgement.
