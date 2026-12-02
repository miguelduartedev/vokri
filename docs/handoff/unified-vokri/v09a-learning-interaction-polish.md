# V09A — Learning interaction polish

## Fixed actions and typography

Flashcards, Learn New, scheduled Review, contextual Review and Course now use a fixed header and action footer with an independently scrollable body. The iOS keyboard raises the footer. Secondary actions move into the scroll body at larger text sizes or reduced heights, leaving room for the primary action and exercise content.

Newsreader display, page and title sizes moved from 38, 34 and 26 pt to 35, 31 and 24 pt. The Flashcard prompt moved from 46 to 42 pt. Newsreader, Inter and native text scaling remain in use.

## Matching and sentence construction

A correct intermediate match saves the original pair receipt and acknowledges it in the same transaction. The resolved tiles retain their slots at roughly 36% opacity and expose disabled state and a matched label to assistive technology. A wrong pair retains its authored correction and a retry action. The board confirms completion once, including supported matching where appropriate. Older saved intermediate feedback can be acknowledged as before.

Selected sentence tiles use a dedicated touch drag grip. Tapping the text returns that occurrence to the bank. Accessible Move earlier and Move later actions operate on the same ordered IDs. The existing Course store saves the order when a drag ends.

## Disposable iOS simulator verification

The comparison uses identical fixture exercises on main and V09A at 393 × 852 pt. [Before and after screenshots](./v09a-simulator.jpg)

| Check | Observed result |
| --- | --- |
| Long revealed Swedish Flashcard | The complete 52 pt Next card button is visible and tappable with the example, morphology and saved-rating panel. On main the button began at y=793 pt and extended below the scroll viewport. On V09A it sits at y=758–810 pt. |
| Contextual Review and larger text | Check answer was tapped with the software keyboard visible and objective feedback appeared. At Accessibility Medium in light mode, all three rating buttons and the subsequent Next card button remained tappable. Learn New and Review completion also retained fixed actions. |
| Course and matching | The long Finnish café prompt and feedback kept their Check answer and Finish lesson actions. Two-, three-, five- and eight-pair boards ran in Finnish and Swedish, including the eight-pair board's page transition. A wrong match showed the authored correction. A partially resolved board survived process termination and resumed without another acknowledgement. |
| Sentence construction | Native touch drags reordered a short sentence and the four authored Finnish café dialogue chunks. The short sentence retained the reordered tiles after process termination and subsequently graded correctly. A native drag in an isolated fixture swapped two identically labelled tiles by ID. An automated regression also covers accessible movement and removal of a specific occurrence. |

VoiceOver actions and matched states were inspected through the simulator accessibility tree. A human VoiceOver walkthrough and physical haptic strength remain unverified. Long construction trays can be reordered in multiple moves when only part of the tray fits on screen.

## Verification and release

Local checks passed with 840 Jest tests, 14 vocabulary pipeline tests, 487 course-validation assertions, eight mocked device-tool tests, TypeScript, lint, Expo configuration and dependency checks, all 20 Expo Doctor checks and both production Hermes exports.

SQLite v7, backup envelope v4, curriculum and scheduling contracts are preserved. The new regression exercises transaction rollback, stale submission rejection, legacy pending feedback and forced-final-pair evidence. V09A did not install a build on the physical iPhone. The next planned installation combines V09A with V09B and uses the existing in-place update workflow to preserve current learning progress.
