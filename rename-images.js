/* EVANA LUXE — gives the converted pictures clean names:  accessories.jpg.webp  ->  accessories.webp
   Step 1 (only shows what would change):   node rename-images.js
   Step 2 (really renames):                 node rename-images.js --go
   Nothing is overwritten. If a clean name already exists, that picture is skipped. */
const fs = require("fs");
const path = require("path");
const DIR = "./images";
const go = process.argv.includes("--go");
let count = 0;
for (const file of fs.readdirSync(DIR)) {
    const m = /^(.+?)(\.(?:jpe?g|png))+\.webp$/i.exec(file);
    if (!m) continue;
    const clean = m[1] + ".webp";
    if (fs.existsSync(path.join(DIR, clean))) { console.log(`skip   ${file}  (${clean} already exists)`); continue; }
    console.log(`${go ? "rename" : "would rename"}  ${file}  ->  ${clean}`);
    if (go) fs.renameSync(path.join(DIR, file), path.join(DIR, clean));
    count++;
}
console.log(go ? `\nDone: ${count} renamed.` : `\n${count} picture(s) would be renamed. Run  node rename-images.js --go  to do it.`);
