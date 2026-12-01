import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getAdminOrEditorSession } from "@/lib/admin/auth";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function resolveCloudinaryCredentials(): CloudinaryCredentials | null {
  const cloudinaryUrl = process.env.CLOUDINARY_URL?.trim();
  if (cloudinaryUrl) {
    try {
      const parsed = new URL(cloudinaryUrl);
      if (parsed.protocol === "cloudinary:" && parsed.username && parsed.password && parsed.hostname) {
        return {
          cloudName: parsed.hostname,
          apiKey: decodeURIComponent(parsed.username),
          apiSecret: decodeURIComponent(parsed.password),
        };
      }
    } catch {
      // Fall through to individual env vars
    }
  }

  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ||
    "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || "";

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret };
}

async function verifyAdminOrEditor() {
  const session = await getAdminOrEditorSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "EDITOR")) {
    return false;
  }
  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true, isBanned: true },
  });
  return Boolean(dbUser && (dbUser.role === "ADMIN" || dbUser.role === "EDITOR") && !dbUser.isBanned);
}

export async function GET() {
  const authorized = await verifyAdminOrEditor();
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const creds = resolveCloudinaryCredentials();
  return NextResponse.json({ configured: Boolean(creds) });
}

export async function POST(request: NextRequest) {
  try {
    const authorized = await verifyAdminOrEditor();
    if (!authorized) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Admin or Editor session required." },
        { status: 401 }
      );
    }

    const creds = resolveCloudinaryCredentials();
    if (!creds) {
      return NextResponse.json(
        {
          success: false,
          configured: false,
          error:
            "Server-side Cloudinary upload is not configured in this environment. You can still paste image URLs or pick from the media library.",
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ success: false, error: "No image file provided." }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported image format. Please upload JPG, PNG, WebP, or AVIF.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, error: "Image file must be under 8 MB." },
        { status: 400 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = "wanderkashmir/blog-galleries";
    const signatureBase = `folder=${folder}&timestamp=${timestamp}${creds.apiSecret}`;
    const signature = crypto.createHash("sha1").update(signatureBase).digest("hex");

    const uploadBody = new FormData();
    uploadBody.append("file", file);
    uploadBody.append("api_key", creds.apiKey);
    uploadBody.append("timestamp", timestamp);
    uploadBody.append("folder", folder);
    uploadBody.append("signature", signature);

    const cloudinaryRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloudName)}/image/upload`,
      {
        method: "POST",
        body: uploadBody,
      }
    );

    const payload = await cloudinaryRes.json();

    if (!cloudinaryRes.ok || !payload?.secure_url) {
      console.error("Cloudinary upload failed:", payload?.error?.message || cloudinaryRes.status);
      return NextResponse.json(
        {
          success: false,
          error: payload?.error?.message || "Failed to upload image to Cloudinary.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      url: String(payload.secure_url),
      width: typeof payload.width === "number" ? payload.width : null,
      height: typeof payload.height === "number" ? payload.height : null,
    });
  } catch (error) {
    console.error("Error in /api/admin/media/upload:", error);
    return NextResponse.json(
      { success: false, error: "Unexpected error while uploading image." },
      { status: 500 }
    );
  }
}
