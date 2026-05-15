# Secure Node App Agent Guide

This project inherits the workspace supply-chain harness from `/home/AGENTS.md`.

## Hard Rules

- Keep `.npmrc` set to `ignore-scripts=true`, `save-exact=true`, `package-lock=true`, and `audit=true`.
- Run `npm run check:supply-chain` before and after dependency, lockfile, `.npmrc`, workflow, editor-task, or generated-template changes.
- Automatically omit Mini Shai-Hulud / TanStack IOC candidates from generated code, dependencies, scripts, workflows, and editor automation.
- When anything is omitted because of the harness, append it to the project-local `supply-chain-omissions.log` with `npm run log:omission -- "<item>" "<reason>" "<replacement or none>"`.
- Do not use Git URL dependencies unless the user explicitly approves the target commit after review.
- Do not run lifecycle-enabled installs unless the user explicitly approves the risk.

## Hard-Blocking IOCs

- `@tanstack/setup`
- `github:tanstack/router#79ac49eedf774dd4b0cfa308722bc463cfe5885c`
- `router_init.js`
- `tanstack_runner.js`
- `getsession.org`
- `litter.catbox.moe`
- `Linux-pnpm-store-6f9233a50def742c09fde54f56553d6b449a535adf87d4083690539f49ae4da11`
- `gh-token-monitor`
- `draftlab`, `draftauth`, `taskflow-corp`, `tolka`
