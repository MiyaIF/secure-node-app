import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const [item = "unspecified", reason = "unspecified", replacement = "none"] = process.argv.slice(2);

const sanitize = (value) =>
  String(value)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/(token|secret|password|key)=\S+/gi, "$1=<redacted>")
    .slice(0, 300);

const line = `${new Date().toISOString()} | ${root} | ${sanitize(item)} | ${sanitize(reason)} | ${sanitize(replacement)}\n`;

for (const logPath of [
  path.join(root, "supply-chain-omissions.log"),
  "/home/supply-chain-omissions.log",
]) {
  try {
    if (!fs.existsSync(logPath)) {
      fs.writeFileSync(
        logPath,
        "# Supply-chain omission log\n# Format: ISO-8601 time | project path | omitted item | reason | replacement or action\n",
      );
    }
    fs.appendFileSync(logPath, line);
  } catch (error) {
    if (logPath === path.join(root, "supply-chain-omissions.log")) {
      throw error;
    }
  }
}

console.log(line.trimEnd());
