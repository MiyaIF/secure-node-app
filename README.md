# Secure Node App Template

Minimal Node project template for Codex-generated projects under `/home`.

## Included Guardrails

- `.npmrc` blocks lifecycle scripts and forces exact package saves.
- `npm run check:supply-chain` scans dependency manifests, lockfiles, workflow files, editor automation, and `node_modules` payload filenames.
- Mini Shai-Hulud / TanStack IOC candidates are omitted from generated project choices and logged to project-local `supply-chain-omissions.log`.
- GitHub Actions runs the same supply-chain check on push and pull request.

## Usage

1. Copy this directory for a new project.
2. Run `npm run check:supply-chain`.
3. When Codex omits a risky candidate, log it:

```sh
npm run log:omission -- "<item>" "<reason>" "<replacement or none>"
```

## Dependency Policy

- Prefer registry-hosted packages pinned to exact versions.
- Avoid Git URL dependencies.
- Keep `ignore-scripts=true` unless the user explicitly accepts the risk.
