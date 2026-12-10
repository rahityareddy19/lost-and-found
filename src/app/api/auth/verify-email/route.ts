import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { token?: string };
    if (body.token) {
      const user = await prisma.user.findFirst({
        where: { verificationToken: body.token },
      });
      if (!user) {
        return NextResponse.json(
          { error: "Verification token invalid or already used." },
          { status: 400 }
        );
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true, verificationToken: null },
      });
      return NextResponse.json({ verified: true, email: user.email });
    }

    // Demo fallback: verify currently signed-in user
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json(
        { error: "Sign in or supply a verification token." },
        { status: 401 }
      );
    }
    await prisma.user.update({
      where: { id: current.id },
      data: { emailVerified: true, verificationToken: null },
    });
    return NextResponse.json({ verified: true, email: current.email });
  } catch (err) {
    return handleApiError(err);
  }
}
