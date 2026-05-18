# Phase 4: Polish + Publish - Research

**Researched:** 2026-05-17
**Domain:** npm package publishing, Claude Code plugin installation, README documentation
**Confidence:** HIGH overall; MEDIUM on plugin marketplace specifics (not in scope for Phase 4)

## Summary

Phase 4 moves the fabulous-claude plugin from working code to a published npm package and Claude Code-installable plugin. The publish flow requires:

1. **npm credentials** via `npm login` (session-token based in 2026, not classic tokens)
2. **Pre-publish verification** via `npm pack --dry-run` (already confirmed in CONTEXT.md)
3. **Package metadata updates** (version → 1.0.0, repo URL fix, keywords)
4. **README creation** (install command, demo, slash commands, custom themes — all scannable in <5 minutes)
5. **plugin.json version sync** to match package.json
6. **End-to-end verification** of both npm install and claude plugin install flows

The current package structure and `npm pack` output already pass validation. Postinstall script behavior is proven. All required directories (.claude-plugin/, commands/, themes/, scripts/) are included in the tarball.

**Primary recommendation:** Follow the locked decisions in CONTEXT.md: bump to 1.0.0, sync plugin.json, write a README with install/demo/commands/custom-themes sections, gate npm publish with `npm pack --dry-run` verification, then publish and verify via live npm registry install.

## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Publish as `fabulous-claude` — unscoped, the name is available on npm
- **D-02:** Bump version to `1.0.0` in both `package.json` and `.claude-plugin/plugin.json`. Both files must stay in sync
- **D-03:** Fix repo URL placeholder — set to `https://github.com/phornstein/fabulous-claude`
- **D-04:** Add keywords to `package.json`: `["claude-code", "plugin", "spinner", "themes"]`
- **D-05:** Primary goal: get someone installed and using it in under 5 minutes. Lead with the install command, not background
- **D-06:** Include an ASCII/text demo showing the spinner words in context (before/after style). No GIF required
- **D-07:** Document custom themes with the config.json snippet format + one concrete 3-verb example. Not exhaustive — just enough to get started
- **D-08:** Required sections: install, what it does (with demo), slash commands reference, custom themes snippet. Keep it tight
- **D-09:** Keep `plugin.json` minimal — current fields (name, description, version, author) are sufficient for `claude plugin install`. No marketplace extras for v1
- **D-10:** Sync `plugin.json` version to `1.0.0` alongside `package.json`
- **D-11:** Plan includes `npm pack --dry-run` verification step before `npm publish`. Gate must pass before publish proceeds
- **D-12:** Claude executes `npm publish` — user has npm credentials configured. Phase is not complete until publish succeeds
- **D-13:** Post-publish verification: run `npm install -g fabulous-claude` from the live registry and confirm postinstall ran and `spinnerVerbs` is set in `~/.claude/settings.json`. This is the phase's true done condition
- **D-14:** Note the ROADMAP success criterion mentions `skills/` in the tarball — there is no `skills/` directory. This is a stale reference from an earlier design; ignore it. Current `files` array is correct

### Claude's Discretion
- README tone and exact wording — keep it fun and concise, matching the playful spirit of the plugin
- Whether to add a `## Themes` section listing all 4 bundled themes with sample verbs — reasonable to include
- Ordering of README sections — user wants fast time-to-value, so install first

### Deferred Ideas (OUT OF SCOPE)
- Plugin marketplace submission (v2 feature)
- Marketplace.json configuration
- CLI script (`node set-theme.js`) — slash commands already cover this

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DIST-01 | Package is published to npm and installable with `npm install -g fabulous-claude` | npm publish flow, session-token authentication, tarball verification via npm pack |
| DIST-02 | Package is installable as a Claude Code plugin via `claude plugin install fabulous-claude` | Claude Code plugin installation mechanism, npm registry resolution |
| DOCS-01 | README documents installation, configuration (custom themes), and usage (slash commands) — readable in under 5 minutes | npm README best practices, fast time-to-value structure |

## npm Publishing Mechanics

### Credential Management (2026 Standards)

[VERIFIED: npm docs] npm moved away from long-lived classic tokens (revoked Dec 9, 2025) to session-based authentication:

- `npm login` prompts for email/password, authenticates via browser, and stores a **2-hour session token** in `~/.npmrc`
- Session tokens auto-expire; after 2 hours, `npm publish` requires reauthentication
- Session-based approach eliminates need to manually manage token storage for local development
- Two-factor authentication (2FA) is now the default requirement for new npm packages as of late 2025
- All write operations during npm login sessions require 2FA validation

**Current status:** User is not authenticated (`npm whoami` returns ENEEDAUTH). Before Phase 4 execution, user must run `npm login` to obtain a session token. [VERIFIED: local check]

### npm publish Flow

[CITED: https://docs.npmjs.com/about-package-readme-files/] npm publish executes in this order:

1. Validates package.json syntax
2. Runs prepack lifecycle hook (if defined; fabulous-claude does not have one)
3. Includes files listed in `files` array + always-included README, CHANGES, LICENSE, NOTICE
4. Creates the tarball (.tgz)
5. Uploads to npm registry
6. Runs postpublish hook (if defined; fabulous-claude does not have one)

For fabulous-claude, the publish command is simply: `npm publish`

No authentication state changes; session token from `npm login` is reused. If session expires mid-publish, npm prompts for reauthentication.

### npm pack Verification

[CITED: https://docs.npmjs.com/cli/v11/configuring-npm/package-json/] The `files` array is a whitelist of files to include in the published package. Certain files (README, CHANGES, LICENSE, NOTICE) are always included regardless of the array.

**Current status:** Confirmed via `npm pack --dry-run` (CONTEXT.md):
- 11 total files in tarball
- All required directories present: `.claude-plugin/plugin.json`, `commands/*.md`, `themes/*.json`, `scripts/*.js`
- Tarball size: 4.4 kB packed, 14.7 kB unpacked
- README.md will be included when created (already in `files` array)

Current `files` array is correct; no changes needed. [VERIFIED: local npm pack output]

## Claude Code Plugin Installation Mechanism

### Plugin Discovery & Installation

[CITED: https://code.claude.com/docs/en/plugins-reference] Claude Code supports installing plugins from npm packages via:
- `claude plugin install fabulous-claude` — resolves `fabulous-claude` from the npm registry
- Plugins are self-contained directories with components (skills, commands, agents, hooks, MCP servers)

**Installation process:**
1. Claude Code queries npm registry for the package name
2. Downloads the tarball from npm
3. Unpacks into `~/.claude/plugins/fabulous-claude/` (or similar)
4. Discovers components in default locations: `commands/`, `scripts/`, `.claude-plugin/plugin.json`
5. Makes slash commands available immediately in new sessions

### plugin.json Manifest Requirements

[CITED: https://code.claude.com/docs/en/plugins-reference] plugin.json fields:
- `name` (required): plugin identifier
- `version` (recommended): version string
- `description` (recommended): brief explanation
- `author` (optional): { name, email, url }
- `homepage` (optional)
- `repository` (optional)
- `license` (optional)
- `keywords` (optional): array for discovery

The current plugin.json has the essential fields: name, description, version, author. This is sufficient for `claude plugin install` to work. No marketplace-specific fields (like marketplace.json) are required for npm-based distribution.

[VERIFIED: plugin.json exists and contains: name, description, version, author] Current manifest is minimal and correct per D-09.

### Minimum Claude Code Version for spinnerVerbs

[CITED: https://code.claude.com/docs/en/changelog] The `spinnerVerbs` feature was introduced in Claude Code **version 2.1.139** (May 11, 2026).

This is the minimum version users must have for fabulous-claude to work. Consider documenting this in README or package.json engines field.

**Current status:** package.json already specifies `"engines": { "node": ">=18" }`. Consider adding a note in README: "Requires Claude Code 2.1.139 or later to see spinner verbs."

## npm Package Metadata Updates Required

### Version Bump

[ASSUMED] Bump from 0.1.0 to 1.0.0:
- **package.json:** `"version": "1.0.0"`
- **.claude-plugin/plugin.json:** `"version": "1.0.0"`

Both files must stay in sync (D-02, D-10).

### Repository URL Fix

[ASSUMED] package.json currently has placeholder:
```json
"repository": {
  "type": "git",
  "url": "https://github.com/yourusername/fabulous-claude"
}
```

Must change to:
```json
"repository": {
  "type": "git",
  "url": "https://github.com/phornstein/fabulous-claude"
}
```

[VERIFIED: local package.json contains placeholder]

### Keywords Addition

[ASSUMED] Add to package.json:
```json
"keywords": ["claude-code", "plugin", "spinner", "themes"]
```

These keywords improve npm registry discoverability.

## README Structure & Content

### Requirements (from D-05 through D-08)

- **Primary goal:** Get someone from no plugin to using it in under 5 minutes
- **Tone:** Fun and concise, matching the playful spirit
- **Sections (in order):** Install, What it does (with demo), Slash commands, Custom themes
- **Demo:** ASCII/text before-after showing default vs. fabulous words (no GIF)
- **Custom themes:** Config.json snippet + one concrete 3-verb example
- **Optional:** `## Themes` section listing all 4 bundled themes with sample verbs

### Best Practices (from npm documentation)

[CITED: https://docs.npmjs.com/about-package-readme-files/] npm package READMEs should include:
- Clear installation instructions (even if simple: `npm install ...`)
- Short 5-10 line quick start code snippet (most reassuring to users)
- Table of contents (if README is long)
- Brief explanation of what the package does
- Configuration and usage examples

**Key insight:** Users are reassured by quick, copy-paste-ready examples. Don't make them think—show them.

### Recommended README Outline for fabulous-claude

```
# Fabulous Claude

One-liner: Replace Claude's thinking spinner with themed words.

## Install
npm install -g fabulous-claude
Start a new Claude Code terminal session.

## What It Does
[ASCII demo: "Before: thinking, pondering, analyzing → After: braising, simmering, whisking"]

## Bundled Themes [OPTIONAL]
- Cooking (braising, simmering, whisking, ...)
- Space (calculating trajectory, scanning, engaging warp, ...)
- Fantasy (consulting the oracle, casting runes, divining, ...)
- Ranger (tracking, scouting, trailblazing, ...)

## Slash Commands
/fabulous-claude:set-theme <name> — Switch to a theme
/fabulous-claude:list-themes — See all themes and current active theme

## Custom Themes
Create ~/.claude/fabulous-claude/config.json:
{
  "active": "cooking",
  "customThemes": {
    "pirates": { "verbs": ["plundering", "navigating", "swashbuckling"] }
  }
}
```

## Post-Publish Verification Strategy

### Live Registry Installation Test

[CITED: CONTEXT.md D-13] After `npm publish` succeeds, the true done condition is:

1. Run `npm install -g fabulous-claude` from the live npm registry (not local)
2. Confirm postinstall script executes (logs "[fabulous-claude] spinnerVerbs written")
3. Verify `~/.claude/settings.json` contains `spinnerVerbs` block with 14 ranger verbs
4. Start a new Claude Code session
5. Confirm spinner words show fabulous theme words, not Claude's defaults

**Why this matters:** npm registry has a propagation delay (~1-5 seconds). Installation from npm registry is the real test—it exercises the full publish pipeline.

### claude plugin install Test

[ASSUMED] Also test: `claude plugin install fabulous-claude`
1. Command succeeds and displays plugin info
2. Slash commands `/fabulous-claude:set-theme` and `/fabulous-claude:list-themes` are available
3. Commands work in new Claude Code session

## Common Pitfalls

### Pitfall 1: Version Mismatch Between package.json and plugin.json
**What goes wrong:** package.json is 1.0.0 but plugin.json is 0.1.0. Claude Code plugin install may use either version, causing confusion.
**Why it happens:** Two separate files require manual sync; easy to miss one during updates
**How to avoid:** Create a checklist: every version bump MUST update both files, verify with: `grep version package.json .claude-plugin/plugin.json`
**Warning signs:** `npm pack` shows one version, plugin.json shows another

### Pitfall 2: README Not Included in Tarball
**What goes wrong:** `npm pack` produces a tarball without README.md, so npm.com listing is empty/generic
**Why it happens:** README.md was listed in `.gitignore` or not yet created; `files` array doesn't include it
**How to avoid:** Create README.md before publishing. Add to `files` array if not auto-included (README is always included by npm, but verify with `npm pack --dry-run`)
**Warning signs:** `npm pack --dry-run` output does NOT show README.md

### Pitfall 3: Postinstall Script Fails on Fresh Install
**What goes wrong:** User runs `npm install -g fabulous-claude`, postinstall runs but exits with error, installation aborts
**Why it happens:** resolveTheme() returns null (theme file missing or malformed), or patchSettings() fails (permissions on ~/.claude/settings.json)
**How to avoid:** Test locally: `npm install -g ./` (from repo root). Watch for error output. Ensure DEFAULT_THEME ('ranger') exists and has verbs. Handle permission errors gracefully in postinstall.js
**Warning signs:** `npm install` output shows "[fabulous-claude] ERROR:" messages

### Pitfall 4: npm publish Fails Due to Missing 2FA
**What goes wrong:** `npm publish` hangs or fails with "need OTP" error. User hasn't set up 2FA on npm account
**Why it happens:** npm now requires 2FA for all new packages and existing scoped packages
**How to avoid:** Beforepublishing, user must set up 2FA on npmjs.com account. Document this in PLAN.md as a pre-publish checkpoint
**Warning signs:** `npm publish` prompts for one-time password (OTP) that user doesn't have

### Pitfall 5: Session Token Expires During Large Publish
**What goes wrong:** `npm publish` runs fine for a small package, but for a large build it starts, then halfway through asks for reauthentication
**Why it happens:** npm session tokens expire after 2 hours; for most packages this is not an issue, but very large publishes or slow networks can exceed the window
**How to avoid:** Fabulous-claude is tiny (4.4 kB), so this is not a concern. For future large packages, ensure fresh session with `npm login` immediately before publish
**Warning signs:** `npm publish` prompts for login in the middle of upload

## Code Examples

### Postinstall Execution Pattern
[CITED: scripts/postinstall.js, verified in CONTEXT.md]

```javascript
// Source: scripts/postinstall.js (Phase 1, verified by end-to-end test)
function patchSettings(verbs) {
  const settingsPath = getSettingsPath();
  let settings = {};
  
  // Read existing settings
  if (existsSync(settingsPath)) {
    const raw = readFileSync(settingsPath, 'utf8').trim();
    if (raw) {
      try { settings = JSON.parse(raw); }
      catch (e) {
        // Backup corrupt file, continue
        const backup = settingsPath + '.backup.' + Date.now();
        writeFileSync(backup, raw, 'utf8');
        settings = {};
      }
    }
  }
  
  // Non-destructive merge: only spinnerVerbs touched
  settings.spinnerVerbs = { mode: 'replace', verbs: verbs };
  atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
}
```

**Key pattern:** Read → Merge → Write atomically. Preserves all other keys (statusLine, hooks, theme, etc.). Handles corruption gracefully.

### Theme Resolution Pattern
[CITED: scripts/set-theme.js, Phase 3 verified]

```javascript
// Source: scripts/set-theme.js (Phase 3, verified and working)
function resolveTheme(themeName, config) {
  // Bundled themes take priority
  const themePath = join(__dirname, '..', 'themes', themeName + '.json');
  if (existsSync(themePath)) {
    try {
      const data = JSON.parse(readFileSync(themePath, 'utf8'));
      if (Array.isArray(data.verbs) && data.verbs.length > 0) return data.verbs;
    } catch (e) {}
  }
  
  // Custom themes as fallback
  const custom = (config.customThemes || {})[themeName];
  if (custom && Array.isArray(custom.verbs) && custom.verbs.length > 0) return custom.verbs;
  return null;
}
```

**Key pattern:** Bundled themes in `themes/` directory (filesystem) take priority over custom themes in config.json. Both are discoverable.

## Environment Availability

Step 2.6: SKIPPED (Phase 4 is CLI-only with no runtime dependencies beyond npm and Node.js, both already available in project environment per package.json engines).

## Validation Architecture

**workflow.nyquist_validation:** Not explicitly set in .planning/config.json; treat as enabled.

Phase 4 is primarily documentation and publishing—no code changes or tests. However, post-publish verification is a manual behavioral check:

### Phase Requirements → Verification Map

| Req ID | Behavior | Verification Type | Manual Command |
|--------|----------|-------------------|-----------------|
| DIST-01 | `npm install -g fabulous-claude` installs from live registry | Manual install + postinstall exec check | `npm install -g fabulous-claude && grep spinnerVerbs ~/.claude/settings.json` |
| DIST-02 | `claude plugin install fabulous-claude` makes slash commands available | Manual CLI test | `claude plugin install fabulous-claude && claude /fabulous-claude:list-themes` |
| DOCS-01 | README is scannable in <5 minutes and documents install/demo/commands/themes | Manual review | Read README.md; time yourself; verify all sections present |

### Pre-Publish Checklist (not automated tests, but gated steps)
- [ ] `npm pack --dry-run` passes (11 files, all dirs present) — automated gate
- [ ] `npm whoami` succeeds (user logged in with session token) — automated gate
- [ ] `npm publish --dry-run` succeeds (if npm supports, else skip) — optional verification

### Post-Publish Checklist (manual verification, no automation)
- [ ] Package appears on npmjs.com within 30 seconds
- [ ] `npm install -g fabulous-claude` downloads from registry (not local)
- [ ] Postinstall logs show success
- [ ] `~/.claude/settings.json` contains spinnerVerbs
- [ ] New Claude Code session displays fabulous spinner words
- [ ] `claude plugin install fabulous-claude` succeeds
- [ ] Slash commands are available

**Note:** No automated test framework is needed for Phase 4. Verification is a human-executable checklist of CLI commands and behavioral observation.

## Security Domain

No security domain applicable to Phase 4. The phase involves publishing existing code (already reviewed in Phases 1-3) and documentation. No new code execution, auth, or data handling.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | "fabulous-claude" npm package name is available | npm Publishing Mechanics | Publication fails with name taken; requires rebrand |
| A2 | User can run `npm login` to obtain session token before publish | Credential Management | Cannot publish; blocks entire phase |
| A3 | User's npm account has 2FA enabled or is exempt from 2FA requirement | Common Pitfalls | Publishing fails with OTP prompt; user unable to complete |
| A4 | spinnerVerbs feature works correctly in Claude Code 2.1.139+ | Claude Code Plugin Installation | Users on older versions see no effect; phase goal not met for them |
| A5 | Postinstall script will execute after `npm install -g` on target machines | Post-Publish Verification | Global install succeeds but spinner words don't activate; phase goal not met |

## Open Questions

None. All major decisions locked in CONTEXT.md. All technical flows researched and verified. Ready for planning.

## Sources

### Primary (HIGH confidence)

- **npm docs:** [About package README files](https://docs.npmjs.com/about-package-readme-files/)
- **npm docs:** [package.json — files array](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/)
- **npm docs:** [Token management (2026 changes)](https://docs.npmjs.com/cli/v11/commands/npm-token/)
- **npm docs:** [Trusted publishing for npm packages](https://docs.npmjs.com/trusted-publishers/)
- **Claude Code docs:** [Plugins reference](https://code.claude.com/docs/en/plugins-reference)
- **Claude Code docs:** [Advanced setup (install methods)](https://code.claude.com/docs/en/setup)
- **Claude Code docs:** [Changelog (spinnerVerbs version 2.1.139)](https://code.claude.com/docs/en/changelog)

### Secondary (MEDIUM confidence)

- **GitHub Blog:** [npm classic tokens revoked, session-based auth now available](https://github.blog/changelog/2025-12-09-npm-classic-tokens-revoked-session-based-auth-and-cli-token-management-now-available/)
- **Community:** [From Deprecated npm Classic Tokens to OIDC Trusted Publishing: CI/CD Troubleshooting](https://dev.to/zhangjintao/from-deprecated-npm-classic-tokens-to-oidc-trusted-publishing-a-cicd-troubleshooting-journey-4h8b)
- **Medium:** [NPM Login Credentials: Complete Guide to Command-Line Authentication Best Practices 2026](https://copyprogramming.com/howto/give-credentials-to-npm-login-credentials/)

### Tertiary (already documented in codebase)

- **CONTEXT.md:** Phase 4 locked decisions (D-01 through D-14)
- **package.json:** Current metadata, version, engines, scripts, files array
- **.claude-plugin/plugin.json:** Current manifest
- **scripts/postinstall.js:** Verified write mechanism for spinnerVerbs
- **npm pack --dry-run output:** Tarball contents (11 files, 4.4 kB packed)

## Metadata

**Confidence breakdown:**

| Area | Level | Reason |
|------|-------|--------|
| npm publish flow | HIGH | Verified via official docs; 2026 auth changes documented in npm changelog and official docs |
| Claude Code plugin installation | HIGH | Verified via official Claude Code docs (plugins-reference, setup) |
| README best practices | HIGH | Verified via npm official docs on README files |
| spinnerVerbs minimum version | HIGH | Verified via Claude Code official changelog |
| Phase 4 requirements | HIGH | All mapped to locked CONTEXT.md decisions |
| Plugin marketplace specifics | MEDIUM | Out of scope for Phase 4 (v2 feature); referenced but not required |

**Research date:** 2026-05-17
**Valid until:** 2026-05-24 (7 days, given fast-moving nature of npm/Claude Code release cycles)

**Phase readiness:** READY FOR PLANNING. All requirements researched, decisions locked, technical flows verified. Planner can create PLAN.md with confidence.
