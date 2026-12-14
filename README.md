# Intent Bench

This desktop view compiles inside cloudlands-fe at `src/views/intent-bench`.
The host supplies Svelte, dependencies, translations and the renderer SDK at
`$features/desktop-views/sdk`. Production view files import host APIs only
through that directory, the shared Bench wire types and generated Paraglide translations. Integration tests may mock the underlying host modules.

BenchShell is the home and workspace surface. FrameBenchSidebar runs in the
native frame. BenchVoice and BenchAgentNavigation provide the voice and tab
controls. Keep these entry points separate so the frame avoids loading chat.

From the frontend root, run `pnpm exec vitest run src/views/intent-bench`.
Publish changes to this repository first, then advance the frontend gitlink.

## Downloadable Bench (experimental Labs)

Enable Show custom views in desktop Labs, paste https://github.com/intent-hq/intent-bench,
review the permissions and install. The **View** menu gains two entries.

- **Bench** enables the full cross-machine shell compiled into the desktop app.
- **Bench Navigator** runs the release ZIP's sandboxed Home screen. Grant workspace reading and cross-machine access
  in Labs to include saved machines. Opening requires the open permission
  and confirmation in Intent.

The host checks the repository, ID and desktopShell declaration before enabling
the native layout. ZIP updates change Navigator. Native behavior changes require
a desktop release. Removing the package removes both entries.

`standalone/` is a separate sandbox home navigator. It does not replace or import
the Svelte implementation. It only calls `window.intentView.listWorkspaces()`
and `window.intentView.openWorkspace(id)`. It mounts inside the host’s `#app`
element. Opening requires confirmation in the trusted host; the request stays
pending until the user opens the workspace. Workspace titles and labels are
rendered as text. No network requests, credentials, host imports or storage are used.

Build with `python3 scripts/build-view.py`. The ignored output is
`dist/intent-view.zip`, containing root-level `intent-view.json`, `view.js` and
`view.css`. Every push to main builds the ZIP and publishes a stable
`view-v<version>` release for the current main commit. The workflow uses the
manifest major and minor numbers and the GitHub Actions run number for the
patch. Increase the minor number if the workflow counter is reset. Reproduce
a release locally with `python3 scripts/build-view.py --release-number 42`. Install using this public repository's GitHub URL in a host that
supports the experimental Labs installer. Older hosts may differ.

The navigator supports machine and workspace search, label groups, pinned-first ordering, unread and
pinned filters, refresh, and workspace opening. Pins and labels are read-only.
The sandbox SDK does not expose workspace creation, label or pin editing, Inbox
triage, voice, agents, remote connection management, settings or native frame
controls. These remain available only through the host or existing Svelte Bench.
The standalone copy currently uses English labels.
