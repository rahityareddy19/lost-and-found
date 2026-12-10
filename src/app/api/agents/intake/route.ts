import { NextResponse } from "next/server";
import { runIntakeAgent } from "@/lib/agents/intelligence";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      title?: string;
      category?: string;
      description?: string;
      brand?: string;
      model?: string;
      color?: string;
      distinctiveMarks?: string;
    };

    const result = runIntakeAgent({
      title: body.title || "",
      category: body.category || "Other",
      description: body.description || "",
      brand: body.brand,
      model: body.model,
      color: body.color,
      distinctiveMarks: body.distinctiveMarks,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
