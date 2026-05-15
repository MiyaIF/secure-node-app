import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];
const warnings = [];

const directDependencySections = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
];

const lifecycleScripts = new Set([
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prepublish",
  "prepublishOnly",
]);

const highRiskScopes = [
  "@tanstack/",
  "@squawk/",
  "@tallyui/",
  "@uipath/",
];

const blockedPackages = new Set([
  "@mistralai/mistralai",
  "@opensearch-project/opensearch",
  "@tanstack/setup",
  "draftauth",
  "draftlab",
  "guardrails-ai",
  "mistralai",
  "taskflow-corp",
  "tolka",
]);

const blockedVersions = new Map([
  ["@opensearch-project/opensearch", new Set(["3.5.3", "3.6.2", "3.7.0", "3.8.0"])],
  ["@squawk/mcp", new Set(["0.9.5"])],
  ["@squawk/weather", new Set(["0.5.10"])],
  ["@squawk/flightplan", new Set(["0.5.6"])],
  ["@tallyui/connector-medusa", new Set(["1.0.1", "1.0.2", "1.0.3"])],
  ["@tallyui/connector-vendure", new Set(["1.0.1", "1.0.2", "1.0.3"])],
  ["guardrails-ai", new Set(["0.10.1"])],
  ["mistralai", new Set(["2.4.6"])],
]);

const badIndicators = [
  "@tanstack/setup",
  "github:tanstack/router",
  "github:tanstack/router#79ac49eedf774dd4b0cfa308722bc463cfe5885c",
  "79ac49eedf774dd4b0cfa308722bc463cfe5885c",
  "router_init.js",
  "tanstack_runner.js",
  "git-tanstack.com",
  "git-tanstack[.]com",
  "getsession.org",
  "filev2.getsession.org",
  "seed1.getsession.org",
  "seed2.getsession.org",
  "seed3.getsession.org",
  "litter.catbox.moe/h8nc9u.js",
  "litter.catbox.moe/7rrc6l.mjs",
  "Linux-pnpm-store-6f9233a50def742c09fde54f56553d6b449a535adf87d4083690539f49ae4da11",
  "gh-token-monitor",
  "com.user.gh-token-monitor",
  "A Mini Shai-Hulud has Appeared",
  "draftlab",
  "draftauth",
  "taskflow-corp",
  "tolka",
  "83.142.209.194",
  "Shai-Hulud: Here We Go Again",
  "claude@users.noreply.github.com",
];

const payloadFilenames = new Set([
  "router_init.js",
  "tanstack_runner.js",
]);

const skippedDirectories = new Set([
  ".git",
  ".next",
  ".cache",
  "coverage",
  "dist",
]);

const rel = (filePath) => path.relative(root, filePath) || ".";
const exists = (filePath) => fs.existsSync(path.join(root, filePath));
const readText = (filePath) => fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
const readJson = (filePath) => JSON.parse(readText(filePath));

const isExactVersion = (spec) => /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(spec);
const isHighRiskPackage = (packageName) =>
  blockedPackages.has(packageName) || highRiskScopes.some((scope) => packageName.startsWith(scope));

const parseNpmrc = (source) => {
  const values = new Map();
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) {
      continue;
    }

    const equalsIndex = line.indexOf("=");
    if (equalsIndex !== -1) {
      values.set(line.slice(0, equalsIndex).trim(), line.slice(equalsIndex + 1).trim());
    }
  }
  return values;
};

const walk = (startPath, visit) => {
  if (!fs.existsSync(startPath)) {
    return;
  }

  const stack = [startPath];
  while (stack.length > 0) {
    const currentPath = stack.pop();
    for (const entry of fs.readdirSync(currentPath, { withFileTypes: true })) {
      const entryPath = path.join(currentPath, entry.name);
      if (entry.isDirectory()) {
        if (!skippedDirectories.has(entry.name)) {
          stack.push(entryPath);
        }
        continue;
      }
      if (entry.isFile()) {
        visit(entryPath, entry.name);
      }
    }
  }
};

const collectFiles = (predicate) => {
  const files = [];
  walk(root, (filePath, fileName) => {
    if (predicate(filePath, fileName)) {
      files.push(filePath);
    }
  });
  return files;
};

const packageNameFromLockPath = (lockPath) => {
  if (!lockPath.includes("node_modules/")) {
    return null;
  }
  const relative = lockPath.split("node_modules/").pop();
  const parts = relative.split("/");
  if (parts[0]?.startsWith("@")) {
    return parts[0] && parts[1] ? `${parts[0]}/${parts[1]}` : null;
  }
  return parts[0] ?? null;
};

const validateNpmrc = () => {
  const npmrcPath = path.join(root, ".npmrc");
  if (!fs.existsSync(npmrcPath)) {
    failures.push(".npmrc is missing");
    return;
  }

  const npmrc = parseNpmrc(readText(npmrcPath));
  for (const [key, expected] of new Map([
    ["audit", "true"],
    ["ignore-scripts", "true"],
    ["package-lock", "true"],
    ["save-exact", "true"],
  ])) {
    const actual = npmrc.get(key);
    if (actual !== expected) {
      failures.push(`.npmrc must set ${key}=${expected}, got ${actual ?? "unset"}`);
    }
  }
};

const validatePackageJson = (filePath) => {
  const packageJson = readJson(filePath);
  for (const section of directDependencySections) {
    for (const [name, spec] of Object.entries(packageJson[section] ?? {})) {
      if (!isExactVersion(spec)) {
        failures.push(`${rel(filePath)} ${section}.${name} must be pinned to an exact version, got "${spec}"`);
      }
      if ((blockedVersions.get(name)?.has(spec) ?? false) || isHighRiskPackage(name)) {
        failures.push(`${rel(filePath)} ${section}.${name}@${spec} is blocked for supply-chain review`);
      }
      if (/^(?:github|git\+|https?:\/\/github\.com)/.test(spec)) {
        failures.push(`${rel(filePath)} ${section}.${name} uses a Git URL dependency: ${spec}`);
      }
    }
  }

  for (const scriptName of Object.keys(packageJson.scripts ?? {})) {
    if (lifecycleScripts.has(scriptName)) {
      failures.push(`${rel(filePath)} lifecycle script is not allowed: ${scriptName}`);
    }
  }
};

const validatePackageLock = () => {
  const lockPath = path.join(root, "package-lock.json");
  if (!fs.existsSync(lockPath)) {
    failures.push("package-lock.json is missing");
    return;
  }

  const lock = readJson(lockPath);
  for (const [location, pkg] of Object.entries(lock.packages ?? {})) {
    const packageName = packageNameFromLockPath(location);
    if (!packageName) {
      continue;
    }

    const version = pkg.version ?? "unknown";
    if ((blockedVersions.get(packageName)?.has(version) ?? false) || isHighRiskPackage(packageName)) {
      failures.push(`${packageName}@${version} in ${location} is blocked for supply-chain review`);
    }

    if (!pkg.link && !pkg.integrity && !pkg.inBundle) {
      failures.push(`lock package is missing integrity: ${location}`);
    } else if (pkg.inBundle && !pkg.integrity) {
      warnings.push(`bundled lock package has no separate integrity: ${location}`);
    }

    if (pkg.resolved) {
      try {
        const resolvedUrl = new URL(pkg.resolved);
        if (resolvedUrl.hostname !== "registry.npmjs.org") {
          failures.push(`lock package resolves outside registry.npmjs.org: ${location} -> ${pkg.resolved}`);
        }
      } catch {
        failures.push(`lock package has a non-URL resolved value: ${location} -> ${pkg.resolved}`);
      }
    }

    if (pkg.hasInstallScript) {
      warnings.push(`dependency has install lifecycle script but .npmrc blocks it: ${location}`);
    }
  }
};

const scanIndicators = () => {
  const files = collectFiles((filePath, fileName) => {
    const relative = rel(filePath);
    return [
      "package.json",
      "package-lock.json",
      "pnpm-lock.yaml",
      "yarn.lock",
      ".npmrc",
      "tasks.json",
      "settings.json",
    ].includes(fileName) || relative.startsWith(".github/workflows/");
  });

  for (const filePath of files) {
    const source = readText(filePath);
    for (const indicator of badIndicators) {
      if (source.includes(indicator)) {
        failures.push(`known Mini Shai-Hulud indicator found in ${rel(filePath)}: ${indicator}`);
      }
    }
  }
};

const scanPayloadFilenames = () => {
  const nodeModulesPath = path.join(root, "node_modules");
  if (!fs.existsSync(nodeModulesPath)) {
    return;
  }

  walk(nodeModulesPath, (filePath, fileName) => {
    if (payloadFilenames.has(fileName)) {
      failures.push(`known Mini Shai-Hulud payload filename found: ${rel(filePath)}`);
    }
  });
};

const validateWorkflowSecurity = () => {
  const workflowFiles = collectFiles((filePath) => {
    const relative = rel(filePath);
    return relative.startsWith(".github/workflows/")
      && [".yml", ".yaml"].includes(path.extname(filePath));
  });

  for (const filePath of workflowFiles) {
    const source = readText(filePath);
    if (/\bpull_request_target\b/.test(source)) {
      failures.push(`${rel(filePath)} uses pull_request_target, which can run fork code in a privileged context`);
    }
    if (/(^|\n)\s*id-token\s*:\s*write\s*(?:#.*)?(?:\n|$)/.test(source)) {
      failures.push(`${rel(filePath)} grants id-token: write; keep OIDC publish credentials isolated from PR workflows`);
    }
    if (/(^|\n)\s*permissions\s*:\s*write-all\s*(?:#.*)?(?:\n|$)/.test(source)) {
      failures.push(`${rel(filePath)} grants permissions: write-all; use least-privilege workflow permissions`);
    }
  }
};

validateNpmrc();
for (const packageJsonPath of collectFiles((_, fileName) => fileName === "package.json")) {
  validatePackageJson(packageJsonPath);
}
validatePackageLock();
scanIndicators();
scanPayloadFilenames();
validateWorkflowSecurity();

const result = {
  passed: failures.length === 0,
  failures,
  warnings,
  checks: {
    npmIgnoreScripts: true,
    exactDirectDependencies: true,
    lockIntegrityRequired: true,
    registryHost: "registry.npmjs.org",
    gitUrlDependenciesBlocked: true,
    miniShaiHuludTanstackIocs: true,
    privilegedPrWorkflowsBlocked: true,
  },
};

console.log(JSON.stringify(result, null, 2));

if (!result.passed) {
  throw new Error("supply-chain check failed");
}
