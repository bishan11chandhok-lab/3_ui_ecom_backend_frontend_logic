import "dotenv/config";
import { getPrisma, disconnectDatabase } from "../src/config/database.js";

async function main() {
  const emailArg = process.argv[2]?.trim().toLowerCase();
  const roleArg = (process.argv[3]?.trim().toUpperCase() || "SUPER_ADMIN") as
    | "SUPER_ADMIN"
    | "ADMIN"
    | "EMPLOYEE";

  if (!emailArg || !["SUPER_ADMIN", "ADMIN", "EMPLOYEE"].includes(roleArg)) {
    console.error("Usage: npm run admin:promote -- <existing-user-email> [SUPER_ADMIN|ADMIN|EMPLOYEE]");
    process.exit(1);
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: emailArg },
    include: { role: true },
  });

  if (!user) {
    console.error(`User '${emailArg}' does not exist. Register the account first.`);
    process.exit(1);
  }
  if (!user.isActive) {
    console.error(`User '${emailArg}' is disabled.`);
    process.exit(1);
  }
  if (roleArg === "SUPER_ADMIN" && !user.emailVerified) {
    console.error(`User '${emailArg}' email is not verified. Verify email before promoting to SUPER_ADMIN.`);
    process.exit(1);
  }

  const targetRole = await prisma.role.findUnique({ where: { code: roleArg } });
  if (!targetRole) {
    console.error(`${roleArg} role not found. Run npm run prisma:seed first.`);
    process.exit(1);
  }

  const [updated, revoked] = await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { roleId: targetRole.id },
      include: { role: true },
    }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);

  await prisma.auditLog.create({
    data: {
      actorType: "SYSTEM",
      actorId: "cli:promote-super-admin",
      action: `RBAC_PROMOTE_${roleArg}`,
      entityType: "User",
      entityId: updated.id,
      metadata: {
        email: updated.email,
        previousRole: user.role.code,
        newRole: roleArg,
        revokedSessions: revoked.count,
      },
    },
  });

  console.log(
    `Promoted ${updated.email} from ${user.role.code} to ${updated.role.code}. Revoked ${revoked.count} existing session(s).`,
  );
}

main()
  .catch((err) => {
    console.error("Promotion failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectDatabase();
  });
