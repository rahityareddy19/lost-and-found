import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";

const DEMO_EMAILS: Record<string, string> = {
  maya: "maya.lin@campus.edu",
  alex: "alex.rivera@campus.edu",
  jordan: "jordan.patel@campus.edu",
  samira: "samira.khan@campus.edu",
  admin: "admin@campus.edu",
};

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const { persona } = (await req.json()) as { persona?: string };
    const email = DEMO_EMAILS[persona || "maya"];
    if (!email) {
      return NextResponse.json({ error: "Unknown demo persona" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "Demo user unavailable" }, { status: 404 });
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        isDemo: true,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
