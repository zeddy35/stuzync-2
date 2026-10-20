#!/usr/bin/env node
/** Emülatörlere demo verisini yükler ve uygulamayı demo modunda başlatır. */
import { spawn } from "node:child_process";

const run = (cmd, args, env = {}) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, args, {
      stdio: "inherit",
      shell: true,
      env: { ...process.env, ...env },
    });
    p.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} ${code}`)),
    );
  });

await run("node", ["scripts/seed-dev.mjs"]);
console.log(
  "\n🚀 Demo: http://localhost:3000  ·  Emülatör paneli: http://127.0.0.1:4000\n",
);
await run("npx", ["next", "dev"], { NEXT_PUBLIC_USE_EMULATORS: "1" });
