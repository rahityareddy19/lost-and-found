import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { saveUploadedImage } from "@/lib/storage";
import { runImageIntelligenceAgentWithVision } from "@/lib/agents/intelligence";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: Request) {
  try {
    await requireUser();
    const formData = await req.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Please attach at least one image file." },
        { status: 400 }
      );
    }
    if (files.length > 5) {
      return NextResponse.json(
        { error: "Maximum 5 images per report." },
        { status: 400 }
      );
    }

    const title = String(formData.get("title") || "");
    const category = String(formData.get("category") || "");
    const color = String(formData.get("color") || "");
    const brand = String(formData.get("brand") || "");

    const uploaded = [];
    for (const file of files) {
      const base64Data = Buffer.from(await file.arrayBuffer()).toString("base64");
      const stored = await saveUploadedImage(file);
      const analysis = await runImageIntelligenceAgentWithVision({
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        base64Data,
        title,
        category,
        color,
        brand,
      });

      uploaded.push({
        ...stored,
        aiTags: analysis.aiTags,
        aiColor: analysis.aiColor,
        aiCategory: analysis.aiCategory,
        aiBrand: analysis.aiBrand,
        aiSummary: analysis.aiSummary,
      });
    }

    return NextResponse.json({ files: uploaded });
  } catch (err) {
    return handleApiError(err);
  }
}
