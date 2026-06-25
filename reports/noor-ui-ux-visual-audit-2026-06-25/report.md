# Noor UI/UX Visual Audit

Date: 2026-06-25  
Audit type: Screenshot-based combined UI, UX, accessibility, and brand review  
Destination: Local report folder  

## Scope

This audit reviews Noor's visible product experience from fresh screenshots captured in this run. The review used the downloaded UI/UX agent context already present in `.codex/agents`:

- Zayn, UI Designer: visual hierarchy, layout, typography, component consistency.
- Mariam, UX Architect: information architecture, navigation, route structure, empty states.
- Hana, UX Researcher: first-time comprehension, trust, likely friction, validation questions.
- Idris, Accessibility Auditor: visible WCAG risks from screenshots.
- Safiya, Brand Guardian: brand coherence, tone, religious trust, identity consistency.

## Evidence Captured

Screenshots are saved in `reports/noor-ui-ux-visual-audit-2026-06-25/screenshots/`.

1. `01-landing-desktop.png` - desktop landing hero.
2. `02-landing-mobile.png` - mobile landing hero.
3. `03-login-desktop.png` - desktop login.
4. `04-signup-mobile.png` - mobile signup.
5. `05-onboarding-desktop.png` - desktop onboarding step 1.
6. `06-faith-dashboard-desktop.png` - desktop Faith dashboard, local default state.
7. `07-tasks-dashboard-desktop.png` - desktop Tasks dashboard, local default state.
8. `08-fitness-dashboard-desktop.png` - desktop Fitness dashboard, local default state.
9. `09-account-mobile.png` - mobile Account screen, local default state.

Capture notes:

- Public/auth/onboarding screenshots were captured from the local app.
- Dashboard screenshots were captured from a local development server with Supabase disabled so default visual states could render without a remote login.
- This report does not claim full WCAG conformance because screenshots cannot prove DOM labels, focus order, ARIA behavior, keyboard access, screen-reader output, or live-region behavior.

## Executive Summary

Noor has a strong product idea and a memorable visual identity on desktop: a private, prayer-centered weekly operating system with calm dark surfaces, warm gold actions, mint faith accents, and clear anti-streak positioning. The desktop landing, auth, and onboarding screens communicate the emotional promise well.

The highest-risk issue is mobile responsiveness. The mobile landing, signup, and account screens visibly clip content horizontally. That is both a UX blocker and a brand trust problem because the first mobile impression looks broken.

The dashboard foundation is promising, especially the Faith page's prayer-first structure, but first-run states need more guidance. Empty cards are large and passive, task creation is unclear in the task calendar, and the light dashboard style loses some of the distinct Noor identity established in the dark marketing/auth experience.

## Strengths To Preserve

- Clear core promise: "Build your week around salah, not around guilt" is memorable and differentiates Noor from streak-based habit apps.
- Strong desktop emotional hierarchy: landing, login, and onboarding screens use scale, contrast, and copy effectively.
- Coherent desktop app shell: logo left, pillar navigation center, utilities/account right.
- Sensible onboarding structure: a finite 1/5 setup flow gives users confidence that setup is bounded.
- Faith dashboard IA: prayer check-in first, then tasks, Quran, accountability, and hadith context.
- Privacy and accountability positioning: the app clearly avoids public feeds and social comparison.

## Prioritized Findings

### P0 - Mobile Layout Is Broken

Evidence: `02-landing-mobile.png`, `04-signup-mobile.png`, `09-account-mobile.png`

Mobile content clips horizontally. The landing headline, eyebrow, secondary CTA, dashboard preview, signup form, helper text, and account navigation exceed a 390px viewport.

Impact:

- Blocks first-session comprehension on mobile.
- Creates WCAG reflow and resize-text risk.
- Damages trust because desktop feels premium while mobile feels unfinished.

Recommended fix:

- Remove fixed desktop widths from mobile layouts.
- Ensure containers use `max-width: 100%`, `min-width: 0`, and viewport-safe padding.
- Stack landing CTAs on small screens.
- Use mobile-specific hero typography and controlled italic word wrapping.
- Replace the mobile app nav with bottom nav, a compact menu, or an intentionally scrollable pill row with edge affordance.
- Regression test 320px, 375px, 390px, 430px, and 200% zoom.

### P0 - Contrast And Tiny Functional Text Need An Accessibility Pass

Evidence: all screenshots, strongest in `03-login-desktop.png`, `04-signup-mobile.png`, `05-onboarding-desktop.png`, `06-faith-dashboard-desktop.png`, `07-tasks-dashboard-desktop.png`, `08-fitness-dashboard-desktop.png`

Muted helper text, placeholders, disabled step labels, calendar labels, prayer/event chips, and secondary links appear too faint or too small.

Impact:

- Likely WCAG 1.4.3 contrast risk.
- Functional labels may be hard for low-vision users, older users, and mobile users.
- Calendar and onboarding controls lose clarity.

Recommended fix:

- Run a measured contrast audit against WCAG AA.
- Raise normal text to 4.5:1 and large text/UI boundaries to 3:1.
- Do not rely on low-contrast placeholders for instructions.
- Set a minimum type size for functional dashboard content and event chips.

### P1 - Empty States Are Too Passive

Evidence: `06-faith-dashboard-desktop.png`, `08-fitness-dashboard-desktop.png`

First-run empty states show what is missing, but not what to do next or what a good entry looks like. Large empty panels make the product feel underpowered.

Impact:

- First-time users may not know the first meaningful action.
- The dashboard can feel sparse despite having many features.

Recommended fix:

- Standardize empty states as: short explanation, one primary action, optional secondary action.
- Example copy:
  - "Add one task after Dhuhr"
  - "Log your first Quran note"
  - "Add your first exercise for Arms"
- Reduce oversized blank card heights when no content exists.
- Use examples that reinforce the prayer-window model.

### P1 - Tasks Page Feels More Like A Prayer Calendar Than A Task Surface

Evidence: `07-tasks-dashboard-desktop.png`

Prayer bands dominate the calendar while task creation and task status feel secondary. A new user may not know whether tasks attach to prayers, time slots, or the side panel.

Impact:

- Weakens the route's purpose.
- Makes the distinctive prayer model visible but not actionable.

Recommended fix:

- Choose a clearer default task view: agenda/list first with calendar secondary, or calendar with explicit "add task here" affordances per prayer window.
- Make task status and creation visually stronger than passive prayer bands.
- Increase prayer/event chip readability and hit area.

### P1 - Mobile App Navigation Needs A Deliberate Pattern

Evidence: `09-account-mobile.png`

The desktop segmented nav is reused on mobile and clips the Circles tab. Account/Settings is not represented as an active destination.

Impact:

- Users cannot see the full app structure.
- Mobile account settings feel visually squeezed and lower quality.

Recommended fix:

- Use a bottom nav for Faith, Tasks, Fitness, Circles.
- Put Account behind the avatar or a More menu.
- If horizontal tabs remain, add visible scroll affordance, safe padding, and no content clipping.

### P1 - Dashboard Brand Falls Back To Generic Productivity UI

Evidence: `06-faith-dashboard-desktop.png`, `07-tasks-dashboard-desktop.png`, `08-fitness-dashboard-desktop.png`

The dark public/auth brand is distinctive, but the light dashboard feels more generic. Pillar colors and utility styling fragment across green, blue, peach, purple, cream, and gold.

Impact:

- Noor's identity recedes after login.
- Tasks and Fitness feel less prayer-centered and more like generic apps.

Recommended fix:

- Define a tighter brand bridge between dark public/auth surfaces and the light app.
- Keep gold as the master action/accent color.
- Define pillar accent limits: Faith mint/green, Tasks restrained blue, Fitness warm peach, Family purple.
- Bring prayer-window language and subtle brand cues into Tasks and Fitness without reducing operational clarity.

### P1 - Faith Tracking Risks Feeling Like Spiritual Performance

Evidence: `06-faith-dashboard-desktop.png`

The product promises "no streaks, no guilt," but the Faith dashboard uses zeros, weekly grids, progress counters, and check-ins around prayer and Quran.

Impact:

- Users may perceive religious practice as scored or judged.
- Brand trust can weaken if the dashboard tone conflicts with the landing promise.

Recommended fix:

- Reframe copy toward rhythm, reflection, anchors, and private intention.
- Avoid overemphasizing zeros and score-like visuals around faith actions.
- Consider replacing some numeric counters with gentle prompts and private reflection states.

### P2 - Onboarding Left Panel Is Decorative Instead Of Helpful

Evidence: `05-onboarding-desktop.png`

The left side repeats marketing positioning while the right side does the actual setup. It does not explain how setup choices shape the dashboard.

Impact:

- Setup feels less consequential.
- Users unfamiliar with terms like madhab, weekly split, accountability, or prayer defaults may hesitate.

Recommended fix:

- Use the left panel for a live setup summary, preview, or plain-language explanation.
- Add brief contextual help for religious/configuration choices.
- Show one concrete example of a day organized around Fajr, Dhuhr, Asr, Maghrib, and Isha.

### P2 - Fitness First-Run Data Looks Inconsistent

Evidence: `08-fitness-dashboard-desktop.png`

The screen says "0 sessions this week" but also shows Personal Records with values.

Impact:

- Users may wonder where the data came from.
- Demo-like values can undermine trust in a private tracking product.

Recommended fix:

- Remove seeded personal records from real empty states.
- Or label them clearly as example/demo data.
- Show an empty PR state until the user logs sessions.

### P2 - Floating "N" Control Competes With The Brand

Evidence: `04-signup-mobile.png`, `09-account-mobile.png`

The small floating dark "N" mark appears over mobile content and does not visually match the primary logo system.

Impact:

- Competes with the Noor logo.
- Blocks or distracts from forms/settings.
- Feels like a separate brand element.

Recommended fix:

- Hide it on auth and small mobile screens.
- Or redesign it as an intentional help/action control with a clear label, accessible name, and safe placement.

### P2 - Religious Trust Details Need More Specificity

Evidence: `06-faith-dashboard-desktop.png`, `05-onboarding-desktop.png`

"Today's Hadith" only cites "Bukhari"; onboarding references religious configuration but does not show much explanation in the first step.

Impact:

- Faith-centered users may expect stronger sourcing and clearer religious settings.

Recommended fix:

- Standardize Islamic terms such as salah, Quran, Dhuhr.
- Cite hadith with fuller references and translation/source approach.
- Explain madhab/prayer calculation settings neutrally and succinctly.

## Accessibility Risks

Screenshot-visible WCAG-relevant risks:

- Serious: mobile horizontal clipping may fail WCAG 1.4.10 Reflow and 1.4.4 Resize Text.
- Serious: muted text and UI boundaries may fail WCAG 1.4.3 Contrast Minimum and 1.4.11 Non-text Contrast.
- Moderate: tiny labels and event chips create resize/text-spacing risk.
- Moderate: compact icon buttons, chips, arrows, swatches, and floating controls may miss target-size expectations.
- Moderate: icon-only controls need verified accessible names and visible affordances.
- Minor: color swatches and status indicators need non-color cues.

Verification still needed:

- Keyboard navigation and focus visibility.
- Screen reader names, roles, states, and reading order.
- Programmatic form-label association.
- Dialog/popover focus management.
- 200% and 400% zoom.
- Reduced motion and high contrast/forced colors.

## Screen Health Summary

1. Landing desktop: strong. Clear identity and hierarchy.
2. Landing mobile: critical responsive failure. Content clips horizontally.
3. Login desktop: strong. Needs contrast refinement.
4. Signup mobile: critical responsive failure. Form and copy clip; primary action is not visible in the first viewport.
5. Onboarding desktop: good structure. Needs more explanatory support and stronger stepper readability.
6. Faith dashboard desktop: solid IA. Empty states and score-like faith tracking need refinement.
7. Tasks dashboard desktop: functional but too calendar/prayer-band dominant. Task workflow needs stronger hierarchy.
8. Fitness dashboard desktop: clean but sparse. Seeded PR data conflicts with zero-session state.
9. Account mobile: responsive/nav issues. Floating "N" overlaps content and nav clips.

## Recommended Remediation Order

1. Fix mobile clipping across landing, auth, and account.
2. Run measured contrast and type-size audit, then update text and UI tokens.
3. Redesign mobile navigation for the app shell.
4. Improve first-run empty states with one clear action and contextual examples.
5. Rework Tasks route hierarchy so task creation/status is primary.
6. Align dashboard visual identity with Noor's darker, warmer brand system.
7. Refine faith copy and scoring visuals to avoid guilt/performance framing.
8. Add onboarding help for madhab, prayer setup, weekly rhythm, and accountability.
9. Remove or label demo-like fitness personal records.
10. Remove or redesign the floating "N" control.

## User Research Questions To Validate

- Can first-time users explain what Noor does after seeing only the landing page?
- Do users understand how tasks relate to prayer windows?
- Do users trust the dashboard when it contains empty states or sample-looking data?
- Can users complete signup and onboarding on mobile without confusion?
- Which onboarding terms need explanation for different levels of religious/practice familiarity?
- Does the dashboard feel supportive rather than guilt-inducing once faith tracking appears?

## Source Constraints

This report is based on screenshot evidence captured during this audit run plus the downloaded local agent role context. It does not use old screenshots or prior visual artifacts as evidence. The dashboard screenshots represent local default-state rendering, not a real user account with live Supabase data.
