# Intent Bench

This experimental desktop view builds as an independent installable package.
The host supplies Svelte, dependencies, translations and the renderer SDK at
`$features/desktop-views/sdk`. Production view files import host APIs only
through that directory, the shared Bench wire types and generated Paraglide translations. Integration tests may mock the underlying host modules.

BenchShell is the home and workspace surface. FrameBenchSidebar runs in the
native frame. BenchVoice and BenchAgentNavigation provide the voice and tab
controls. Keep these entry points separate so the frame avoids loading chat.

[Install Intent Bench](intent://install-view?repo=intent-hq/intent-bench)

If your Markdown reader blocks the link, copy
`intent://install-view?repo=intent-hq/intent-bench` into the browser address bar
or use the manual steps below. Review the source and permissions before installing.

In Intent, enable **Settings → Labs → Show custom views**, paste
`https://github.com/intent-hq/intent-bench`, review the full access prompt and
choose **View → Bench**. The package executes inside Intent with access to
your files, accounts and connected machines. Only approve code you trust.
The shell release is independent of the frontend release.

## Downloadable Bench (experimental Labs)

The release ZIP installs the full Bench shell separately from Intent. It contains
`intent-view.json`, `shell.js`, and `shell.css` at its root.
Full Bench requires a host supporting
`shellApi: 1`, the official repository ID, and native approval of the exact shell
digest. A changed shell requires approval again; older hosts may differ.

Run `pnpm install --frozen-lockfile`, then `pnpm build`. The result is
`dist/intent-view.zip`. To reproduce a release number, build the shell first and
run `python3 scripts/build-view.py --release-number 42`. Release CI uses the same
locked dependencies. ZIP metadata and compiler filenames are stable.

`shell.js` is a JavaScript expression returning a synchronous factory. Call it
with the host SDK map keyed by exact external import paths. `sdk.frameOnly`
selects a separate frame factory that returns only `FrameBenchSidebar`, without
executing the app graph. The app factory returns all four shell components.
Svelte 5.60.0 is shared with the host, never bundled. The generated
`dist/shell-imports.json` records the external module requirements by factory.

The host must put each shell surface inside `.intent-bench-shell`. The stylesheet
uses CSS scope to contain component styles and generated Tailwind utilities;
it does not ship a global reset. Host theme tokens and shared SDK component
styles remain host-owned. `scripts/shell-theme.css` records the utility token
mapping used by this package. Keep it aligned with the shell API contract.

No publish or installation step is part of the local build.

### Live development

Run `pnpm dev` and choose **Install from local directory** in Intent Labs.
Select `dist` after the first build. Remove a GitHub installation of Bench
first. Only approve a folder you control. Every future build has full app
access. Saving source files rebuilds the archive and refreshes the view.
