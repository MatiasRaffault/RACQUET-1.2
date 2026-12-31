import fs from "fs";

const API_KEY = process.env.TENNISSTATS_API_KEY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!API_KEY) {
    throw new Error("Falta la clave TENNISSTATS_API_KEY en los Secrets de GitHub.");
  }

  // 1. Traer próximos partidos
  const url = `https://api.tennisstats.com/upcoming-matches-list?key=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Error al conectar con TennisStats: ${res.status}`);
  }
  const data = await res.json();

  // 2. Extraer IDs únicos de los jugadores (hasta 50 para no saturar la API)
  const matches = Array.isArray(data?.data) ? data.data : [];
  const idSet = new Set();
  for (const m of matches) {
    const ids = [
      m.player1_id, m.player2_id,
      m.home_id, m.away_id,
      m.player_1_id, m.player_2_id,
      m.player1?.id, m.player2?.id
    ];
    for (const id of ids) {
      if (id) idSet.add(Number(id));
    }
  }
  const playerIds = [...idSet].slice(0, 50);

  // 3. Traer estadísticas (últimos 12 meses) de cada jugador
  const playerStats = {};
  for (const id of playerIds) {
    try {
      const statsUrl = `https://api.tennisstats.com/player-stats?key=${API_KEY}&player_id=${id}&period=last12`;
      const statsRes = await fetch(statsUrl);
      if (statsRes.ok) {
        const statsJson = await statsRes.json();
        if (statsJson?.data?.[0]) {
          playerStats[id] = statsJson.data[0];
        }
      }
      await sleep(250);
    } catch (err) {
      console.warn(`No se pudo traer stats del jugador ${id}:`, err.message);
    }
  }

  // 4. Guardar todo en public/data/tennisstats.json manteniendo "overview"
  fs.mkdirSync("public/data", { recursive: true });
  fs.writeFileSync(
    "public/data/tennisstats.json",
    JSON.stringify(
      {
        updatedAt: new Date().toISOString(),
        overview: data,
        playerStats,
      },
      null,
      2
    )
  );

  console.log(`¡Listo! Guardados ${matches.length} partidos y stats de ${Object.keys(playerStats).length} jugadores.`);
}

main();
