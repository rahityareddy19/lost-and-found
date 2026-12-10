import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { signupSchema } from "@/lib/validation";
import { ensureSeeded } from "@/lib/seed";
import { handleApiError } from "@/lib/api-helpers";
import { recordAgentLog } from "@/lib/agents/workflow";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid signup details" },
        { status: 400 }
      );
    }

    const { name, email, password, institutionId, phone } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const institution = await prisma.institution.findUnique({
      where: { id: institutionId },
    });
    if (!institution) {
      return NextResponse.json(
        { error: "Selected campus institution was not found." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);
    const verificationToken = crypto.randomBytes(20).toString("hex");

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        institutionId,
        phone: phone || null,
        role: "STUDENT",
        emailVerified: false,
        verificationToken,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        institutionId: true,
      },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await recordAgentLog({
      actorId: user.id,
      agentName: "USER",
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user.id,
      summary: `New campus user ${user.name} registered at ${institution.name}.`,
    });

    return NextResponse.json(
      {
        user,
        verificationToken,
        message: "Account created! Please verify your email or continue in demo mode.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
