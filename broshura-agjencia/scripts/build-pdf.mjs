// Generates Broshura-Sherbimet-Digjitale.pdf from index.html using the
// installed Google Chrome / Microsoft Edge in headless mode (no npm packages).
// Usage:  node broshura-agjencia/scripts/build-pdf.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = join(root, "index.html");
const out = join(root, "Broshura-Sherbimet-Digjitale.pdf");

const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error("Chrome/Edge nuk u gjet. Vendosni CHROME_PATH ose printojeni nga shfletuesi (shih README).");
  process.exit(1);
}

execFileSync(
  browser,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    "--virtual-time-budget=12000", // time for web fonts + QR code
    `--print-to-pdf=${out}`,
    pathToFileURL(html).href,
  ],
  { stdio: "ignore" },
);

if (!existsSync(out)) {
  console.error("PDF-ja nuk u krijua.");
  process.exit(1);
}
const pages = (readFileSync(out, "latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
console.log(`OK: ${out}\n${pages} faqe · ${(statSync(out).size / 1024 / 1024).toFixed(1)} MB`);
if (pages !== 10) console.warn("Kujdes: pritej 10 faqe. Kontrolloni për përmbajtje që del jashtë faqes.");
