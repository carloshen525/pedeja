import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";

nextEnv.loadEnvConfig(process.cwd());

const prisma = new PrismaClient();

// Migrações idempotentes conhecidas que podem ser reaplicadas com segurança
// caso uma tentativa anterior tenha falhado no meio (ex.: P3009).
const AUTO_RESOLVE_MIGRATIONS = new Set([
  "20261231203000_menu_digital_marketing",
]);

async function main() {
  let failedMigrations = [];

  try {
    failedMigrations = await prisma.$queryRawUnsafe(
      `SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL`,
    );
  } catch {
    // Banco novo: a tabela _prisma_migrations ainda não existe.
    return;
  }

  for (const row of failedMigrations) {
    const migrationName = row?.migration_name;
    if (typeof migrationName !== "string") continue;
    if (!AUTO_RESOLVE_MIGRATIONS.has(migrationName)) continue;

    const updated = await prisma.$executeRawUnsafe(
      `UPDATE _prisma_migrations
       SET rolled_back_at = NOW()
       WHERE migration_name = $1
         AND finished_at IS NULL
         AND rolled_back_at IS NULL`,
      migrationName,
    );

    console.log(
      `[migrations] Migração "${migrationName}" com falha anterior marcada como rolled back para reaplicação idempotente (${updated} registro).`,
    );
  }
}

main()
  .catch((error) => {
    console.error("[migrations] Falha ao verificar migrações:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
