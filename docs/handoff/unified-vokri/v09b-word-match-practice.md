# V09B — Standalone Word Match practice

Open **Cards → Today → Word Match** in either language, including when Review has zero due words. Select Learned words, a reached Course unit, My Words or Combined, then choose 10, 20 or All eligible. The setup shows the actual pair count and requires four pairs that can appear together.

Learned words come from genuine Course encounters or successful first-pass Cards and Review evidence. Course examples use the taught form and meaning. Exact label equivalents are deduplicated and conflicting spellings or known gloss alternatives stay off the board together. That check uses recorded glosses and their explicit alternatives. Other semantic overlaps depend on editorial coverage.

## Interaction and persistence

The initial English and target-language columns shuffle independently. Replacement uses the two vacated slots and leaves other tiles in place. A wrong pair retains the first selection and adds both involved pairs to the pool for one optional revisit. Practise again starts another independent round. The latest round, including its summary, is retained per language until replacement.

A correct tap commits the distinct pair and its pending feedback together. A guarded second transition settles the refill. Recovery preserves the queued order, selection and phase. A changed or archived personal entry is skipped if its match is unfinished. The summary retains completed pairs and reports the skipped entries.

The additive SQLite v8 migration adds one Word Match table. Backup envelope v5 includes it, while historical backups remain readable. A v7/v4 restore with a pending contextual Review receipt preserved the existing learner tables. A v8/v5 round trip restored pending Word Match feedback beside that same Review session and settled the pair once. Word Match time counts under Cards through the existing tracker. Tests compared enrolments, ratings, schedules, familiarity, Course state and contextual Review records before and after repeat and revisit rounds.

## Disposable iOS verification

[Simulator evidence for setup, live board, incorrect feedback, replacement, resume and completion](./v09b-simulator.jpg)

- Matched ten Finnish pairs on a 393 × 852 pt simulator in dark mode. Incorrect feedback kept the first tile selected. Recorded frames showed the correct-pair highlight, fade and replacement in the same two slots. A two-pair revisit was offered after completion.
- Terminated Expo Go with a selected tile, then again with saved correct feedback. The first restart preserved the selection. The second settled the same pair once and left the other slots in place.
- Matched Swedish personal words in light mode on a 375 × 667 pt simulator with Accessibility Medium and Reduce Motion. A request for 20 words resolved to five available pairs. The progress header and feedback stayed visible while scrolling to the last row.
- Simulator checks cover native gestures, placement and recovery. Human screen-reader usability and physical haptic strength remain unverified.

## Verification and release

Local checks covered 850 Jest tests, 14 vocabulary pipeline tests, course validation, eight mocked device-tool tests, TypeScript, lint, Expo configuration and dependency checks, all 20 Expo Doctor checks and both production Hermes exports.

The combined V09A/V09B in-place release is a separate step. This milestone used disposable simulator data.
