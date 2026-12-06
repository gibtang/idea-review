import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { randomUUID, webcrypto } from "node:crypto";
import { spawnSync } from "node:child_process";

const mode = process.argv[2];
if (!["create", "reset"].includes(mode)) {
  console.error("Usage: npm run admin:create | npm run admin:reset");
  process.exit(2);
}

const readline = createInterface({ input: stdin, output: stdout });
const email = (await readline.question("Account email: ")).trim().toLowerCase();
readline.close();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Enter a valid email address.");
  process.exit(2);
}

async function hiddenPassword(label) {
  if (!stdin.isTTY) throw new Error("Run this command in a terminal so the password stays hidden.");
  stdout.write(`${label}: `);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let value = "";
    const onData = (key) => {
      if (key === "\u0003") {
        stdin.setRawMode(false);
        stdin.pause();
        reject(new Error("Cancelled."));
      } else if (key === "\r" || key === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (key === "\u007f" || key === "\b") {
        value = value.slice(0, -1);
      } else {
        value += key;
      }
    };
    stdin.on("data", onData);
  });
}

try {
  const password = await hiddenPassword("Password (12+ characters)");
  if (password.length < 12 || password.length > 2000) throw new Error("Password must contain 12–2,000 characters.");
  const salt = Buffer.from(webcrypto.getRandomValues(new Uint8Array(16))).toString("hex");
  const key = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", salt: Buffer.from(salt, "hex"), iterations: 310_000, hash: "SHA-256" }, key, 256,
  );
  const hash = Buffer.from(bits).toString("hex");
  const quote = (value) => `'${value.replaceAll("'", "''")}'`;
  const id = randomUUID();
  const now = new Date().toISOString();
  const statement = mode === "create"
    ? `INSERT INTO users (id,email,password_hash,password_salt,created_at) SELECT ${quote(id)},${quote(email)},${quote(hash)},${quote(salt)},${quote(now)} WHERE NOT EXISTS (SELECT 1 FROM users);`
    : `UPDATE users SET password_hash=${quote(hash)},password_salt=${quote(salt)} WHERE email=${quote(email)};`;
  const target = process.argv[3] === "--local" ? "--local" : "--remote";
  const result = spawnSync("npx", ["wrangler", "d1", "execute", "idea-review", target, "--command", statement], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
  if (mode === "reset") {
    const sessions = spawnSync("npx", ["wrangler", "d1", "execute", "idea-review", target, "--command", `DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email=${quote(email)});`], { stdio: "inherit" });
    if (sessions.status !== 0) process.exit(sessions.status ?? 1);
  }
  console.log(mode === "create"
    ? "Admin created if this database had no account."
    : "Password updated if the account exists; sign in again on other sessions.");
} catch (error) {
  stdin.setRawMode?.(false);
  console.error(error instanceof Error ? error.message : "Admin command failed.");
  process.exit(1);
}
