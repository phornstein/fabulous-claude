# Pitfalls Research
**Domain:** Claude Code status-word theme plugin
**Researched:** 2026-05-17
**Confidence:** MEDIUM — Hook/plugin API documented via Context7 (HIGH confidence); status-word interception mechanism is still unverified as a direct hook capability (LOW confidence); npm patterns from official npm docs (HIGH confidence); UX/config patterns from domain experience (MEDIUM confidence).

---

## Critical Pitfalls

### Pitfall 1: Status Words Are Not a Hook-Addressable Surface

**What goes wrong:** The project assumes rotating "thinking" words (sussing, cooking, pondering) can be intercepted via the Claude Code hook system. They cannot. The hook API exposes lifecycle events: `PreToolUse`, `PostToolUse`, `Notification`, `UserPromptSubmit`, `Stop`, `SessionEnd`, etc. None of these events fire during the thinking-spinner phase, and none carry a "status word" payload that can be modified. The changelog confirms the thinking spinner was rearchitected to inline messages like "still thinking" / "almost done thinking" — controlled entirely by Claude Code's renderer, not the hook layer.

**Why it happens:** The hook system is designed for workflow control (block/allow tool use, inject context, audit logs), not for UI presentation interception. Status words are a display-layer concern, not a pipeline concern.

**How to avoid:** Research must confirm — before any implementation work begins — whether there is a documented, official mechanism to customize status text. Two candidate surfaces exist that are worth investigating as alternatives:
1. **`subagentStatusLine`** — The `settings.json` `subagentStatusLine` key allows a plugin to provide a custom command that renders the subagent panel rows. This is scoped to subagent status lines, not the main thinking spinner. Verify exact scope before betting the roadmap on it.
2. **Plugin `themes/` directory** — Plugins can define color themes (JSON files in `themes/`). This is color-only, not text-replacement.

If neither surfaces the status words, the entire core value of the project is blocked. This must be the first technical validation task.

**Warning signs:** Any design that says "we'll intercept the spinner via a hook" without citing a specific hook event name and payload field is speculative. Treat it as blocked until proven otherwise.

**Phase to address:** Phase 1 / Technical Spike — before any feature implementation.

---

### Pitfall 2: Building on Undocumented Internal State

**What goes wrong:** Developers discover that Claude Code's status words are stored in a config file, an internal JSON structure, or a JavaScript module, and write code that reads/writes that internal state directly (file patching, environment variable injection, monkey-patching the npm package internals). The plugin works on the current version but breaks silently on every Claude Code update.

**Why it happens:** When the official API surface doesn't cover the desired feature, the path of least resistance is to reach into internals. This is especially tempting because Claude Code is an npm package and its internals are readable.

**How to avoid:** Enforce a strict rule: the plugin touches only documented surfaces — `settings.json` hooks, `.claude/commands/*.md` slash commands, and the `plugin.json` manifest. If a feature requires undocumented access, flag it as blocked rather than implementing it against internals.

**Warning signs:** Implementation references `node_modules/@anthropic/claude`, file paths inside the Claude Code installation directory, or environment variables not listed in official docs.

**Phase to address:** Phase 1 architecture decision — define the allowed surface area before writing a line of feature code.

---

### Pitfall 3: Hook Scripts Blocking Claude's Operation

**What goes wrong:** The hook script registered in `settings.json` hangs, crashes, or exits with a non-zero code, which causes Claude Code to block or behave erratically. The default timeout for `SessionEnd` hooks is 1.5 seconds (auto-raised to 60 seconds max based on per-hook settings). Plugin-provided hooks do not increase the session budget. A hung hook in a PreToolUse position blocks the tool call entirely.

**Why it happens:** Hooks run synchronously from Claude's perspective. If the hook script: (a) has a startup cost (Node.js cold start, `npx` resolution), (b) reads a malformed config file and throws an uncaught exception, (c) exits with code 2 when it should exit with 0, or (d) hangs waiting on stdin that never arrives — Claude Code stalls or errors.

**How to avoid:**
- Write hooks as fast shell scripts or pre-compiled binaries, not `npx`-invoked Node.js scripts (cold start is 200–800ms per invocation)
- Always exit 0 on non-blocking success, exit 2 only to explicitly block a tool call
- Wrap all stdin reads in a timeout
- Test hook exit codes manually: `echo '{"hook_event_name":"Notification"}' | ./hook.sh; echo $?`
- Log errors to stderr (Claude captures stderr as feedback), never let exceptions propagate silently

**Warning signs:** Hook uses `npx` or `node` without pre-caching; hook reads config with no error handling; hook exits non-zero for unexpected input shapes.

**Phase to address:** Phase implementing hook registration.

---

### Pitfall 4: Plugin Directory Structure Mistakes

**What goes wrong:** The plugin's functional files (commands, hooks, agents) are placed inside `.claude-plugin/` instead of at the plugin root. Claude Code ignores them silently. The plugin appears to install successfully but none of its commands or hooks work.

**Why it happens:** The directory structure is counterintuitive: only `plugin.json` lives in `.claude-plugin/`. Everything else (`commands/`, `hooks/`, `agents/`, `themes/`, `settings.json`) must be at the plugin root. Developers who see `.claude-plugin/` as "the plugin folder" naturally put everything there.

**How to avoid:** Follow the documented layout exactly:
```
my-plugin/
├── .claude-plugin/
│   └── plugin.json        ← ONLY the manifest here
├── commands/              ← At root
├── hooks/                 ← At root
│   └── hooks.json
└── settings.json          ← At root
```

**Warning signs:** Commands or hooks defined in `.claude-plugin/commands/` or `.claude-plugin/hooks/`. Plugin installs cleanly but `/status-theme` command doesn't appear.

**Phase to address:** Phase 1 scaffold / Phase implementing slash commands.

---

### Pitfall 5: npm Package Publish Misconfiguration

**What goes wrong:** The published npm package is missing the hook scripts (not included in `files`), the `bin` entry points to a non-executable file, or the package name conflicts with an existing package. Users `npm install` successfully but the plugin does nothing.

**Why it happens:** npm's default publish behavior excludes files not listed in `files` (if the field exists) or includes everything except `.npmignore`-listed files. The `bin` field needs an executable file with a shebang line; on Unix `chmod +x` is needed before publishing. Package name squatting is common in npm.

**How to avoid:**
- Always include a `files` field in `package.json` explicitly listing `dist/`, `commands/`, `hooks/`, `.claude-plugin/`, `settings.json`
- Verify the `bin` target file has `#!/usr/bin/env node` and is executable (`chmod +x`)
- Run `npm pack --dry-run` and inspect the output before publishing
- Run `npm publish --dry-run` first
- Check npm for name availability before settling on a package name
- The `repository.url` in `package.json` must exactly match the GitHub repo URL (affects trusted publisher workflows)

**Warning signs:** `npm pack` output doesn't list hook scripts or command files; `ls -la bin/` shows no executable bit; `npm info <package-name>` returns an existing package.

**Phase to address:** Phase implementing npm publish workflow.

---

### Pitfall 6: Config File Parsing Silent Failures

**What goes wrong:** The theme config file (`~/.claude/status-themes.json` or project-level) is malformed, uses the wrong encoding, or has extra trailing commas (invalid JSON). The plugin silently falls back to defaults or crashes with an unreadable error. The user thinks the plugin is working but their theme is never applied.

**Why it happens:** JSON is strict — trailing commas, comments, unquoted keys are all invalid. Users editing config files by hand regularly introduce these. Without explicit validation and user-facing error messages, failures are invisible.

**How to avoid:**
- Parse config with `JSON.parse()` wrapped in `try/catch` and emit a clear error message to stderr naming the file and the parse error
- Validate the parsed object against a schema (AJV or a simple hand-rolled validator) and report unknown/missing fields specifically
- Provide a `--validate-config` flag or slash command that checks the config and reports errors before they affect behavior
- Define a minimal fallback theme that activates when config is invalid, rather than crashing

**Warning signs:** Config parsing code that doesn't have a catch block; no schema validation; fallback that silently succeeds with no log output.

**Phase to address:** Phase implementing config file loading.

---

### Pitfall 7: Slash Command Scope Confusion (Global vs Project)

**What goes wrong:** The `/status-theme` slash command is defined in `~/.claude/commands/` (global) but users install the plugin at project scope, or vice versa. The command doesn't appear in the right context. Alternatively, the command file uses argument placeholders (`$1`) but the user invokes it without arguments, causing the prompt to contain the literal string `$1`.

**Why it happens:** Slash commands in Claude Code are markdown files in `.claude/commands/` (project) or `~/.claude/commands/` (global). The plugin's npm install script must place them in the right location, and users need to understand scope. Argument handling via `$1`/`$2` is simple substitution with no default value support.

**How to avoid:**
- Make the install script's scope choice explicit in the README with a decision tree
- Provide sensible behavior when arguments are omitted (list available themes instead of erroring)
- Test both global and project-level installation paths in the test suite
- The command file should include an `argument-hint` frontmatter field so Claude Code shows the expected syntax

**Warning signs:** Install script hardcodes a path without checking whether the user wants global vs project scope; no argument validation in the command markdown.

**Phase to address:** Phase implementing slash commands.

---

### Pitfall 8: Claude Code Version Incompatibility

**What goes wrong:** The plugin registers hooks or uses plugin manifest fields that were added in a Claude Code version the user hasn't updated to. Or Claude Code ships a breaking change to the hook input schema, renaming or removing a field the plugin depends on. The plugin breaks silently or with a cryptic error.

**Why it happens:** Claude Code updates frequently (changelog shows weekly releases). The hook input types (e.g., `SubagentStop` gained `agent_id` and `agent_transcript_path` in version 2.0.42) evolve without major version bumps. The `subagentStatusLine` feature and plugin marketplace are relatively new surface areas.

**How to avoid:**
- Document the minimum Claude Code version required in the README and `plugin.json`
- Use the `minimumVersion` field in settings if available
- Access hook input fields defensively (check for existence before use)
- Pin tested Claude Code versions in CI and run tests against each new release
- Subscribe to the Claude Code changelog

**Warning signs:** Plugin code assumes specific field names from hook input without existence checks; no minimum version documented; no CI that runs against Claude Code updates.

**Phase to address:** Phase 1 (document minimum version); ongoing (changelog monitoring).

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Hardcode theme file path to `~/.claude/status-themes.json` | Simpler code, no path resolution logic | Breaks for users with non-standard HOME, breaks on Windows (if Claude ever runs there) | Only acceptable if documented as a known limitation in v1; fix in v2 |
| Ship hook as a bash script (not compiled) | No build step, easy to read | Bash unavailable on some setups; `jq` dependency not guaranteed | Acceptable for v1 if README documents `jq` as prerequisite |
| No config schema validation | Faster to ship | User typos cause silent failures; support burden grows | Not acceptable — add basic validation from day one |
| Use `npx` to invoke hook script | Zero install friction | 200–800ms cold start per hook invocation; breaks in offline environments | Not acceptable for hooks that run frequently |
| Skip `npm pack --dry-run` check | Faster publish cycle | Published packages missing required files; users get broken installs | Not acceptable — add to publish checklist |
| Store active theme in the config file only | Simple state management | Config file edits by user during a session aren't picked up without restart | Acceptable for v1 if documented; add file-watcher in v2 |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|---------------|------------------|
| `settings.json` hooks | Placing hook config inside `.claude-plugin/hooks.json` only, not wiring it into the `settings.json` hooks stanza | Plugin must either ship a `hooks/hooks.json` at plugin root OR provide install instructions for adding to user's `~/.claude/settings.json` |
| Slash command arguments | Using `$1` with no fallback — if user types `/status-theme` with no argument, `$1` is literally empty string | Add argument-hint frontmatter; handle the no-argument case with a theme listing behavior |
| Plugin `settings.json` keys | Adding custom keys to the plugin's `settings.json` expecting Claude Code to pass them to hooks | Only `agent` and `subagentStatusLine` keys are supported in plugin `settings.json`; custom config must live in a separate file |
| npm `bin` field | Pointing bin to a `.js` file without a `#!/usr/bin/env node` shebang | Always add shebang; always `chmod +x` before publishing |
| Hook stdin parsing | Using `JSON.parse(fs.readFileSync('/dev/stdin'))` which blocks indefinitely if stdin is empty | Use `process.stdin` event-based reading with a timeout fallback |
| `subagentStatusLine` command | Assuming it runs on every thinking-spinner tick | It runs periodically on subagent panel updates, not on the main thinking spinner |
| Config file location | Assuming `~/.claude/` always exists at install time | Check and create the directory if absent; never assume it pre-exists |

---

## "Looks Done But Isn't" Checklist

- [ ] Plugin installs via `npm install -g` without errors — but hook scripts are missing from the package because `files` field in `package.json` doesn't include them
- [ ] `/status-theme cooking` slash command appears in Claude Code — but switching the theme doesn't persist because the command writes to a temp location, not the canonical config file
- [ ] Theme words appear to change — but it's because the previous session's cached theme was replaced; the new theme doesn't survive a fresh Claude Code session
- [ ] Hook script exits 0 — but it throws a JavaScript exception to stderr on malformed config, which Claude surfaces as a warning the user ignores
- [ ] README says "5-minute install" — but the install silently fails on machines where `jq` isn't installed because the bash hook depends on it without checking
- [ ] All built-in themes are defined — but the custom theme format isn't documented or validated, so users can't actually define their own
- [ ] `npm publish` succeeds — but `npm pack --dry-run` would have shown that hook scripts weren't included because they lacked a matching `files` entry
- [ ] The plugin works on the developer's machine — but the hook script path uses an absolute path (`/Users/dev/...`) baked in, not the installed package path
- [ ] Status words "change" during testing — but only because the developer manually edited the config; the hook integration was never actually wired up
- [ ] Version `1.0.0` is tagged and published — but there's no `engines.node` field in `package.json`, so users on old Node versions get cryptic parse errors

---

## Pitfall-to-Phase Mapping

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| Technical spike / feasibility | Status words not hook-addressable (Pitfall 1) | Make this the first question answered before any other work begins |
| Architecture decision | Building on undocumented internals (Pitfall 2) | Define allowed surface area in an ADR before implementation |
| Plugin scaffold | Wrong directory structure (Pitfall 4) | Use the documented layout from day one; add a structural test |
| Hook implementation | Hook blocking Claude / bad exit codes (Pitfall 3) | Test hook exit codes manually and in CI; use fast scripts |
| Config loading | Silent config parse failures (Pitfall 6) | Add schema validation and user-facing error messages in the same phase |
| Slash command | Scope confusion / missing argument handling (Pitfall 7) | Test global and project install paths; handle no-argument case |
| npm publish | Package missing files, broken bin (Pitfall 5) | Add `npm pack --dry-run` to publish checklist; test global install in CI |
| Ongoing maintenance | Claude Code version incompatibility (Pitfall 8) | Document minimum version; subscribe to changelog; add defensive field access |

---

## Sources

- Claude Code hooks documentation (via Context7 `/websites/code_claude`): hook types, exit code semantics, timeout defaults, stdin/stdout protocol — HIGH confidence
- Claude Code plugin structure reference (via Context7 `/websites/code_claude`): directory layout, plugin.json, `settings.json` supported keys — HIGH confidence
- Claude Code slash commands reference (via Context7 `/websites/code_claude`): command definition, argument placeholders, scope — HIGH confidence
- Claude Code changelog (via Context7 `/websites/code_claude`): thinking spinner rearchitecture to inline messages, SubagentStop new fields — HIGH confidence
- Claude Code `subagentStatusLine` documentation (via Context7 `/websites/code_claude`): scope and behavior — HIGH confidence
- npm `bin` field and publish documentation (via Context7 `/websites/npmjs`): executable mapping, publish requirements — HIGH confidence
- npm `repository.url` matching requirement for trusted publishers (via Context7 `/websites/npmjs`) — HIGH confidence
- Status-word hook interception feasibility: no official documentation found confirming this is possible — LOW confidence (assessed as likely blocked)

---

*Pitfalls research for: Claude Code status-word theme plugin*
*Researched: 2026-05-17*
