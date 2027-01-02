import { createServer } from "node:http";
import { loadEnvConfig } from "@next/env";
import { parse } from "cookie";
import next from "next";
import { Server } from "socket.io";
import { getCompanyBlockReason } from "./lib/company";
import { APP_NAME } from "./lib/constants";
import { ROLES, type Role } from "./lib/permissions";
import { prisma } from "./lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  SESSION_COOKIE,
  verifySessionToken,
} from "./lib/session";
import {
  ADMIN_ROOM,
  companyRoom,
  setSocketServer,
  type SocketSession,
} from "./lib/socket-server";
import { startCampaignWorker } from "./services/server/campaign-worker";

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

async function start() {
  await app.prepare();

  const httpServer = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      console.error("[server] Erro ao tratar requisição:", error);
      if (!response.headersSent) {
        response.statusCode = 500;
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
      }
      if (!response.writableEnded) {
        response.end("Erro interno do servidor.");
      }
    });
  });

  const io = new Server(httpServer, {
    path: "/socket.io",
    serveClient: false,
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.use(async (socket, nextFn) => {
    try {
      const cookies = parse(socket.handshake.headers.cookie ?? "");
      const requestedMode = socket.handshake.auth?.mode;
      const isAdminMode = requestedMode === "admin";

      if (isAdminMode) {
        const adminSession = await verifySessionToken(
          cookies[ADMIN_SESSION_COOKIE],
        );
        if (
          !adminSession ||
          adminSession.surface !== "admin" ||
          adminSession.role !== "SUPER_ADMIN"
        ) {
          nextFn(new Error("unauthorized"));
          return;
        }

        const admin = await prisma.user.findUnique({
          where: { id: adminSession.userId },
          select: { id: true, name: true, username: true, role: true, active: true },
        });
        if (!admin || !admin.active || admin.role !== "SUPER_ADMIN") {
          nextFn(new Error("unauthorized"));
          return;
        }

        const socketSession: SocketSession = {
          userId: admin.id,
          username: admin.username,
          name: admin.name,
          role: "SUPER_ADMIN",
          companyId: null,
          isAdmin: true,
          impersonating: false,
        };
        socket.data.session = socketSession;
        nextFn();
        return;
      }

      const session = await verifySessionToken(cookies[SESSION_COOKIE]);
      if (!session || session.surface === "admin") {
        nextFn(new Error("unauthorized"));
        return;
      }

      if (session.surface === "impersonation") {
        if (!session.companyId) {
          nextFn(new Error("unauthorized"));
          return;
        }
        const [master, company] = await Promise.all([
          prisma.user.findUnique({
            where: { id: session.userId },
            select: { id: true, name: true, username: true, role: true, active: true },
          }),
          prisma.company.findUnique({
            where: { id: session.companyId },
            select: { id: true },
          }),
        ]);
        if (
          !master ||
          !master.active ||
          master.role !== "SUPER_ADMIN" ||
          !company
        ) {
          nextFn(new Error("unauthorized"));
          return;
        }
        const socketSession: SocketSession = {
          userId: master.id,
          username: master.username,
          name: master.name,
          role: "ADMIN",
          companyId: company.id,
          isAdmin: false,
          impersonating: true,
        };
        socket.data.session = socketSession;
        nextFn();
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: {
          id: true,
          name: true,
          username: true,
          role: true,
          active: true,
          company: {
            select: {
              id: true,
              status: true,
              subscriptionStatus: true,
              subscriptionEndDate: true,
            },
          },
        },
      });

      if (
        !user ||
        !user.active ||
        user.role === "SUPER_ADMIN" ||
        !user.company ||
        getCompanyBlockReason(user.company)
      ) {
        nextFn(new Error("unauthorized"));
        return;
      }

      const role = user.role as Role;
      if (!ROLES.includes(role)) {
        nextFn(new Error("unauthorized"));
        return;
      }

      const socketSession: SocketSession = {
        userId: user.id,
        username: user.username,
        name: user.name,
        role,
        companyId: user.company.id,
        isAdmin: false,
        impersonating: false,
      };
      socket.data.session = socketSession;
      nextFn();
    } catch (error) {
      console.error("[socket] Falha na autenticação:", error);
      nextFn(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const session = socket.data.session as SocketSession | undefined;
    if (!session) return;

    if (session.isAdmin) {
      socket.join(ADMIN_ROOM);
    } else if (session.companyId) {
      socket.join(companyRoom(session.companyId));
    }

    console.log(
      `[socket] Conectado: ${session.username} (${session.role}${session.isAdmin ? " · admin" : ""}${session.impersonating ? " · impersonando" : ""})`,
    );
  });

  setSocketServer(io);

  if (dev) {
    const upgradeHandler = app.getUpgradeHandler();
    httpServer.on("upgrade", (request, socket, head) => {
      const url = request.url ?? "";
      if (
        url.startsWith("/_next/webpack-hmr") ||
        url.startsWith("/_next/turbopack-hmr")
      ) {
        upgradeHandler(request, socket, head);
      }
    });
  }

  httpServer.listen(port, hostname, () => {
    console.log(
      `> ${APP_NAME} pronto em http://${hostname}:${port} (${dev ? "desenvolvimento" : "produção"})`,
    );
    startCampaignWorker();
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[server] Recebido ${signal}. Encerrando com segurança...`);

    setSocketServer(undefined);
    io.close();
    httpServer.close(() => {
      prisma
        .$disconnect()
        .catch(() => undefined)
        .finally(() => process.exit(0));
    });

    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((error: unknown) => {
  console.error("[server] Falha ao iniciar a aplicação:", error);
  process.exit(1);
});
