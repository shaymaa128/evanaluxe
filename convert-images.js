/* EVANA LUXE — turns every picture in the "images" folder into a small WebP.
   One time setup (in the website folder):   npm install sharp
   Then run:                                  node convert-images.js
   - Your original .jpg/.jpeg/.png files are NOT deleted (copy them somewhere safe, then delete them from the website folder).
   - slide1..slide4 and the cat- pictures are made wide (1600) / medium; the rest are product size (900). */
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const DIR = "./images";
const QUALITY = 75;

function widthFor(name) {
    const n = name.toLowerCase();
    if (/^slides?\s*\(?\d/.test(n) || n.includes("hero") || n.includes("background") || n.includes("bg")) return 1600;
    if (n.startsWith("cat-") || n === "home.jpeg" || n === "ramadan.jpeg") return 700;
    if (n.includes("logo")) return 300;
    return 900;
}

(async () => {
    let before = 0, after = 0;
    for (const file of fs.readdirSync(DIR)) {
        if (!/\.(jpe?g|png)$/i.test(file)) continue;
        const input = path.join(DIR, file);
        const output = path.join(DIR, file.replace(/\.\w+$/, ".webp"));
        try {
            await sharp(input).rotate().resize({ width: widthFor(file), withoutEnlargement: true })
                .webp({ quality: QUALITY }).toFile(output);
            const a = fs.statSync(input).size, b = fs.statSync(output).size;
            before += a; after += b;
            console.log(`${file}  ${(a / 1024).toFixed(0)} KB  ->  ${(b / 1024).toFixed(0)} KB`);
        } catch (error) {
            console.log(`SKIPPED ${file}: ${error.message}`);
        }
    }
    console.log(`\nTotal: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`);
})();
