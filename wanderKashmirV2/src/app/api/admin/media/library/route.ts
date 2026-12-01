import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAdminOrEditorSession } from "@/lib/admin/auth";
import { isValidImageUrl } from "@/lib/places/galleryValidation";

export interface MediaLibraryItem {
  url: string;
  label: string;
  source: "blog" | "place";
}

export async function GET() {
  try {
    const session = await getAdminOrEditorSession();
    if (!session || (session.role !== "ADMIN" && session.role !== "EDITOR")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [seoPages, places] = await Promise.all([
      prisma.seoLandingPage.findMany({
        where: { imageUrl: { not: null } },
        select: { title: true, imageUrl: true },
        orderBy: { updatedAt: "desc" },
        take: 40,
      }),
      prisma.place.findMany({
        select: { name: true, imageUrl: true, gallery: true },
        orderBy: { updatedAt: "desc" },
        take: 30,
      }),
    ]);

    const seen = new Set<string>();
    const items: MediaLibraryItem[] = [];

    const addItem = (url: string | null | undefined, label: string, source: "blog" | "place") => {
      if (!url || typeof url !== "string") return;
      const trimmed = url.trim();
      if (!trimmed || seen.has(trimmed) || !isValidImageUrl(trimmed)) return;
      seen.add(trimmed);
      items.push({ url: trimmed, label, source });
    };

    for (const p of seoPages) {
      addItem(p.imageUrl, p.title || "SEO / Blog Image", "blog");
    }

    for (const pl of places) {
      addItem(pl.imageUrl, pl.name || "Place Cover", "place");
      if (Array.isArray(pl.gallery)) {
        for (const g of pl.gallery as Array<Record<string, unknown>>) {
          if (g && typeof g.url === "string") {
            addItem(g.url, (typeof g.alt === "string" && g.alt) || pl.name || "Place Gallery", "place");
          }
        }
      }
    }

    return NextResponse.json({ items: items.slice(0, 60) });
  } catch (error) {
    console.error("Error loading media library:", error);
    return NextResponse.json({ items: [] }, { status: 500 });
  }
}
