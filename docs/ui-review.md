# Aurora

Use npm run aurora after changing scripts/aurora-entry.js. Commit the generated aurora.js alongside the source for file previews and Worker builds. The bundle contains Three.js vector and Euler math and GSAP, with no remote scripts. Motion follows reduced-motion settings and the canvas is paused outside the viewport. SVG serves as a fallback. The animated rim is decorative. Only the central number represents the score.

Refresh the synthetic screenshots in docs/aurora with node scripts/dusk.cjs. Compare with docs/dusk. Review the first screen at 320 and 390 pixels, including pending scores, and check navigation with reduced motion. Physical iPhone performance remains to be measured.

Local guidance under .agents/skills/frontend-design contains Anthropic's frontend-design skill and selected Impeccable reference material in impeccable-reference. The Impeccable CLI and telemetry workflow are not installed. The visual direction follows the supplied recording. Retain contrast under bright edges, readable labels for missing measurements, and no additional data collection.

# Circle and workout update

[Friends](dusk/Friends.png) · [Profile](dusk/Profile.png) · [Compete](dusk/Compete.png) · [Awards](dusk/Awards.png) · [Log](dusk/Log.png) · [Summary](dusk/Summary.png)

The home layout stays in place. Use translucent panels, the floating dock and reduced-motion support. For the Circle carousel use the same side inset as the body at each breakpoint.

Rings are references for training minutes, sleep and recovery. Unavailable values use muted tracks. Weekly awards reflect the last seven days of available summaries. Challenge goals start on acceptance and compare available data for seven dates. Neither a cheer nor a challenge grants access to additional stats. Photos are cropped locally and stored in the Friends profile. A cheer belongs to a connection, independent of the current highlight. To check these flows run node test_friends.cjs with CHROME_PATH set.

The log sheet offers a choice of six activities, compact entry after selection, an in-sheet 90-second rest timer and a single confirmation for new manual workouts. Swipe left to reveal removal guidance, then tap the cross. The summary uses minutes times effort for session load. Highest weights compare with earlier logged dates. Check actual iPhone input, swipe behavior and photo import before release.

# Dusk update

See [Today](dusk/Today.png), [Sleep](dusk/Sleep.png), [Recovery](dusk/Recovery.png), [Log](dusk/Log.png) and [Friends](dusk/Friends.png). Run node scripts/dusk.cjs with CHROME_PATH to refresh synthetic captures and check chart selection, shared workout eligibility, set layout and effort controls. The visual direction now uses plum surfaces, apricot for actions and strain, and lavender for sleep. The recovery summary shows the numeric score and text in a landscape. Device system typography selects Apple's native font on iPhone. Active-day awards use rolling seven-day counts and may differ between viewers with different permissions. The earlier review below records the previous iteration.

# Tempo UI review

Baseline 5ec6811. Compare [before](ui-before/tempo390.png) with [after](ui-after/tempo390.png). This pass covers the daily dashboard and shared mobile styling. Keep the existing five navigation actions so quick logging remains central. Account and onboarding pages need a separate review. No deployment or scoring changes.

The browser app uses plain JS template functions, inline SVG, CSS and a Cloudflare Worker. Use the system font, tabular numbers, 21px cards, high contrast surfaces and short press feedback under reduced-motion guards. Lavender marks sleep, blue marks strain, and recovery uses a labelled severity scale. Do not infer low stress from absent data.

| Skill | Purpose | Source | Installation status | Verification status | Automatic activation |
|---|---|---|---|---|---|
| ui-ux-pro-max | Design lookup | nextlevelbuilder/ui-ux-pro-max-skill c5bf3c9 | Local copy in .agents/skills/ui-ux-pro-max | Python design query ran | AGENTS guidance, host discovery unverified |
| tempo-ui | Regression workflow | Project v1 | .agents/skills/tempo-ui | Workflow exercised manually | AGENTS guidance |
| Playwright | Browser QA | npm 1.55.0 | Existing dev tool | Chrome passed | Manual |

Update the local skill by reviewing a new upstream revision and replacing the matching .claude/skills folder copy and license. Remove either skill by deleting only its directory and corresponding AGENTS guidance. No new runtime packages or MCP connections. The lookup suggested marketing page sections, so only its single-message hierarchy was useful. Reviewed the maxbogo directory and OpenAI, Anthropic and Vercel catalogs. No active v0 or Galileo integration. React components and additional animation engines would complicate the existing static build. No external design service received member data.

## Verification

Run node check.cjs and node scripts/ui-review.cjs with CHROME_PATH pointing to Chrome. Set PREVIEW_DIR to an existing directory for check.cjs captures. Main browser suite passed 320, 390 and 1300px. Additional checks passed 320, 375, 390, 430, 768, 844 and 1440px for selected element overflow, reduced dial motion and recovery navigation. 375px used enlarged text. Friend profile, model and Python tests passed. Windows py launcher failed so suites were invoked separately.

Subjective home review out of ten after two iterations. Hierarchy 9, spacing 8, visual polish 8, clarity 8, originality 7. The original three identical dial sizes gave no clear priority. The second iteration removed a duplicate label and freed vertical space above the dock. No performance, WCAG compliance or user-study score assigned. Check iPhone Safari, VoiceOver, large Dynamic Type, real synced values and long workout names before release.
