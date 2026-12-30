import { readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
for (const f of readdirSync(".").filter((x) => x.endsWith(".js")))
  execFileSync(process.execPath, ["--check", f], { stdio: "inherit" });
