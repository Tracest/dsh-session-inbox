# Changelog

## 0.6.1 — 2026-12-14

- Restore the workbench on DSH 0.3.0-rc.1 and rc.2. Preserve stylesheet metadata
  when decorating the native workspace and use the updated UI primitives.
- Wait for the desktop renderer to mount its sidebar stylesheet. Disconnect
  the observer on mount, timeout or disposal.
- Track the active session menu by opener ID on 0.3 while retaining older hooks.
- Add both 0.3 release candidates to the 19-pair regression matrix and exercise
  the packed plugin in a clean Windows Desktop profile.
- Run 97 JavaScript and 6 installer tests. Test native fallback with a real
  factory change because the fingerprint ignores comments.

## 0.6.0 — 2026-11-12

- Match native hooks by structure instead of by exact bytes. Canonical anchors strip
  whitespace and comments and treat every quote style alike, then map each edit back
  to the original text, so untouched bytes stay identical.
- Replace the byte-equal factory check with a structural fingerprint of the factory
  body. A release that only reformats or minifies the native module now keeps the
  workbench instead of silently falling back to the native list.
- Check the native factory's shape before decorating and validate the adapted
  factory syntax before shipping it; a changed hook still degrades to native.
- Add 0.2.2-rc.2, whose workspace module ships minified on one line with template
  literals, as a regression fixture (17 upstream pairs).
- Report `native-structure-changed` when the loaded factory no longer matches the
  inspected shape, instead of the previous byte-level `native-factory-changed`.
- Open the row menu through the context-menu trigger when a release routes it there
  (0.2.2-rc.2 dropped `openSessionMenu`), instead of giving up on the workbench.
- Name the missing hooks in the capability failure (`browser-hooks-unavailable: …`)
  and carry the render error into `browser-contract-changed: …`.
- Rebuild the compact shell for DSH 0.2.2's nested sidebar: the panel seats stay on
  one row and the region takes the leftover height, so the Working and Settled
  shelves stay pinned below the inbox. Older layouts keep the original compact grid;
  the grid is only applied where the region is still a direct child of the shell root,
  which is what collapsed the scroll area to zero height on 0.2.2-rc.2.
- Let the fallback notice name its reason and dismiss on click instead of vanishing
  after eight seconds.
- Write host diagnostics to the temp probe log only when `DSH_SESSION_INBOX_DEBUG`
  is set; a normal boot no longer touches the filesystem.
- Pass 91 JavaScript and 6 installer tests.

## 0.5.0 — 2026-11-06

- Replace exact-release runtime copies with an enhancement of the currently loaded
  native workspace. Keep the official plugin, dependency graph and native CSS enabled.
- Admit DSH 0.1.7-rc.1 through pre-1.0 releases, except known-broken 0.2.2-alpha.2.
  Check capabilities and factory identity instead of rejecting an unfamiliar version.
- Restore native UI on changed hooks, stale module bytes, missing UI capabilities,
  render failure or lifecycle disposal. Preserve rounded icons and floating Undo.
- Retain 16 upstream pairs as regression fixtures; add isolated browser coverage
  for fallback and a workflow to check newly published DSH releases on demand.
- Pass 85 JavaScript and 6 installer tests, plus 15 isolated Windows Web checks
  on each of 0.1.7-rc.1, 0.2.1-rc.5 and 0.2.2-rc.1 (45 browser checks).

## 0.4.5 — 2026-11-05

- Support 16 exact DSH releases: 0.1.7-rc.1/rc.2, 0.2.0-rc.1/rc.2,
  0.2.1-alpha.1–alpha.5, 0.2.1-rc.1–rc.5 and 0.2.2-alpha.3/rc.1.
  Select each release's own published workspace adapter; keep unverified versions guarded.
- Identify older hosts through their owning runtime when the boot manifest lacks
  release metadata, including launchers installed through directory links.
- Preserve legacy native menu slots, rename access and keyboard dismissal.
  Handle older optional sidebar wrappers, hover groups, shortcut hooks and row slots.
- Retain the rounded icons, floating Undo notice, storage key and backup format.
- Pass 75 JavaScript tests, 6 installer tests and 13 isolated Windows Web checks
  on each supported runtime (208 browser checks). Fixtures make empty test sessions
  visible in the workbench; no model API calls or cross-platform acceptance claims.
- Exclude 0.2.2-alpha.2 after native first-run and session-creation failures;
  its first-run failure also reproduced without the plugin.

## 0.4.4 — 2026-11-05

- Give workbench controls a consistent Claude-inspired appearance with small,
  rounded, monochrome SVG icons and subtle warm-gray hover backgrounds. Keep
  the existing Settle, restore, native menu and keyboard actions.
- Move transient notices into a bottom floating toast without shifting the
  session list. Keep Settle feedback short, with Undo and an accessible close
  button; Escape dismisses a focused toast.
- Dismiss notices after five seconds of unpaused time. Hover and keyboard focus
  pause the countdown; a new action resets it and replaces the undo target.
- Retain the DSH `0.2.2-rc.1` engine guard, existing storage key and backup format.

## 0.4.3 — 2026-11-05

- Adapt to DSH `0.2.2-rc.1` using its published native workspace and sidebar
  artifacts, retaining the exact engine guard. DSH `0.2.1-rc.5` users keep `0.4.2`.
- Route session menus, right click and Shift+F10 through the new native
  context-menu service so built-in actions and extension entries remain available.
- Honor native rename permissions on title double-click, and keep blank-session
  menu actions disabled.
- Use the package engine requirement in the builder and optional local installer
  to prevent version checks from drifting apart. Rebuild the checked-in bundle
  and update regression coverage for the current native styles and menu contract.
- Preserve the existing list-state storage key and backup format.

## 0.4.2 — 2026-11-03

- Carry the Windows sidebar fix from `0.4.1+windows.1` under a normal patch version.
  DSH accepts build metadata but does not treat it as a newer version than `0.4.1`.
- Rebuild the browser adapter with the new version; runtime behavior is unchanged.
- Update the author market index and compatibility descriptions for the verified
  DSH `0.2.1-rc.5` scope. Linux and arbitrary third-party plugin combinations remain unverified.

## 0.4.1+windows.1 — 2026-11-02

- Resolve compact-sidebar CSS classes from the active official sidebar stylesheet,
  supporting the different class hashes in Windows Desktop builds.
- Normalize Windows checkout line endings before building the browser adapter.
- Preserve the official sidebar, all native fallback styles, conversations and list metadata.
- Verify Windows cold starts, layout switching at 1280×820 and 1471×1200,
  search, project filtering and native session menus. Add Windows stylesheet regression coverage.

## 0.4.1 — 2026-10-31

- Fix missing native list, row and workspace-picker CSS after switching to the original layout.
  Compact-shell cleanup now preserves all four native compatibility sheets.
- Isolate original mode from workbench input/button styles.
- Keep the original list's default spacing; use a small return control beside its
  header rather than an additional toolbar. It hides while native search is open.
- Prevent disposal of an older shell instance from clearing the replacement's layout mode.

## 0.4.0 — 2026-10-31

- Put the five native tool entries and original-layout control above the session list.
- Reveal collapsed search matches without changing saved folds; highlight literal matches.
- Reuse native session menus, leading decorations and hover extensions.
- Prioritize pending interactions in the untitled inbox and mark unseen completions,
  including completions behind global panels. Opening or settling clears the reminder.
- Support native search shortcuts, arrow/Home/End navigation, Enter to open,
  Shift+Enter to settle or restore, and Escape to clear search.
- Export list metadata to a portable JSON file and preview a merge before restoring.
  Keep current records and preferences by default; never import conversation bodies.
- Keep running work in the lower Working shelf and manual Settle in the lower Settled shelf.

The compatibility target remains DSH 0.2.1-rc.5. Restart DSH after updating when
tasks are idle so all native conversation UI dependencies bind cleanly.
