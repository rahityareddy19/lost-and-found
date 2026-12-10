import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/validation";
import { hashPassword } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if ("newPassword" in body) {
      const parsed = resetPasswordSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid reset request" },
          { status: 400 }
        );
      }
      const user = await prisma.user.findFirst({
        where: {
          resetToken: parsed.data.token,
          resetTokenExpiry: { gt: new Date() },
        },
      });
      if (!user) {
        return NextResponse.json(
          { error: "Reset token is invalid or expired." },
          { status: 400 }
        );
      }
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: await hashPassword(parsed.data.newPassword),
          resetToken: null,
          resetTokenExpiry: null,
        },
      });
      return NextResponse.json({ message: "Password updated! You can now sign in." });
    }

    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });
    if (!user) {
      return NextResponse.json({
        message: "If that campus email exists, a simulated reset link has been generated.",
        demoResetToken: null,
      });
    }

    const resetToken = crypto.randomBytes(16).toString("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken,
        resetTokenExpiry: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    return NextResponse.json({
      message: "Demo password reset token generated (email delivery simulated).",
      demoResetToken: resetToken,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
