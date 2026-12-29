const fs = require("node:fs");
const path = require("node:path");

const source = path.join("mobile-dist", "mobile.html");
const destination = path.join("mobile-dist", "index.html");

if (!fs.existsSync(source)) {
  throw new Error("mobile.html não foi gerado na compilação.");
}

fs.copyFileSync(source, destination);
console.log("Página mobile preparada para Android!");
