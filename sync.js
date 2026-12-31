import fs from "fs";

const API_KEY = process.env.TENNISSTATS_API_KEY;

async function main() {
  if (!API_KEY) {
    throw new Error("Falta la clave TENNISSTATS_API_KEY en los Secrets de GitHub.");
  }

  // Primera prueba con el endpoint /overview de la documentación
const url = `https://api.tennisstats.com/upcoming-matches-list?key=${API_KEY}`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`Error al conectar con TennisStats: ${res.status}`);
  }

  const data = await res.json();

  // Crea la carpeta public/data si no existe y guarda el archivo
  fs.mkdirSync("public/data", { recursive: true });
  fs.writeFileSync(
    "public/data/tennisstats.json",
    JSON.stringify({ updatedAt: new Date().toISOString(), overview: data }, null, 2)
  );

  console.log("¡Listo! Datos guardados en public/data/tennisstats.json");
}

main();
