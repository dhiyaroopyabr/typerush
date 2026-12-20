// DAY 14: Optional PostgreSQL persistence. The game remains runnable without a
// database during early development; when DATABASE_URL is configured, completed
// races are persisted through Prisma.
import { PrismaClient } from "@prisma/client";

let prisma;
if (process.env.DATABASE_URL) {
  prisma = new PrismaClient();
}

export async function saveRaceResult(race) {
  if (!prisma) return null;
  return prisma.race.create({
    data: {
      roomCode: race.roomCode,
      mode: race.mode,
      passage: race.passage,
      startedAt: new Date(race.startedAt),
      finishedAt: new Date(race.finishedAt),
      participants: {
        create: race.results.map((player) => ({
          playerName: player.name,
          finishPosition: player.position,
          wpm: player.wpm,
          accuracy: player.accuracy,
          progress: player.progress,
          finishTimeMs: player.finishTimeMs,
          outcome: player.outcome
        }))
      }
    },
    include: { participants: true }
  });
}

export async function getRecentRaces(limit = 20) {
  if (!prisma) return [];
  return prisma.race.findMany({
    take: limit,
    orderBy: { finishedAt: "desc" },
    include: { participants: true }
  });
}

export async function disconnectDatabase() {
  if (prisma) await prisma.$disconnect();
}
