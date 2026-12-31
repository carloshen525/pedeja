#!/bin/sh
set -e

echo "[entrypoint] Verificando migrações com falha anterior..."
node prisma/repair-migrations.mjs

echo "[entrypoint] Aplicando migrações do banco de dados..."
./node_modules/.bin/prisma migrate deploy

if [ "${SEED_DATABASE:-true}" = "true" ]; then
  echo "[entrypoint] Populando dados iniciais (seed idempotente)..."
  ./node_modules/.bin/tsx prisma/seed.ts
fi

echo "[entrypoint] Iniciando PedeJá na porta ${PORT:-3000}..."
exec ./node_modules/.bin/tsx server.ts
