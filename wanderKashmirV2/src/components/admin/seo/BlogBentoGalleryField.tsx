"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import {
  Image as ImageIcon,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Star,
  LayoutGrid,
  Upload,
  FolderOpen,
  GripVertical,
  Loader2,
  Eye,
  EyeOff,
  X,
  AlertCircle,
} from "lucide-react";
import {
  BlogBentoGalleryConfig,
  BlogGalleryImage,
  BlogGalleryLayout,
  BentoTileSize,
} from "@/lib/blog/galleryValidation";
import { isValidImageUrl } from "@/lib/places/galleryValidation";
import BlogBentoGallery from "@/components/blog/BlogBentoGallery";

interface MediaLibraryItem {
  url: string;
  label: string;
  source: "blog" | "place";
}

interface BlogBentoGalleryFieldProps {
  value: BlogBentoGalleryConfig;
  onChange: (next: BlogBentoGalleryConfig) => void;
}

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_BYTES = 8 * 1024 * 1024;

export default function BlogBentoGalleryField({
  value,
  onChange,
}: BlogBentoGalleryFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showPreview, setShowPreview] = useState(false);
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const [bulkInput, setBulkInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryItems, setLibraryItems] = useState<MediaLibraryItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const normalizeItems = (list: BlogGalleryImage[]): BlogGalleryImage[] =>
    list.map((item, idx) => ({ ...item, order: idx }));

  const updateItems = (nextItems: BlogGalleryImage[], forceEnable?: boolean) => {
    onChange({
      ...value,
      enabled: forceEnable ?? value.enabled,
      items: normalizeItems(nextItems),
    });
  };

  const addEmptyItem = () => {
    const isFirst = value.items.length === 0;
    updateItems(
      [
        ...value.items,
        {
          url: "",
          alt: "",
          caption: null,
          order: value.items.length,
          isFeatured: isFirst,
          size: isFirst ? "large" : "small",
        },
      ],
      isFirst ? true : undefined
    );
  };

  const updateItem = (index: number, patch: Partial<BlogGalleryImage>) => {
    const next = value.items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    updateItems(next);
  };

  const removeItem = (index: number) => {
    const next = value.items.filter((_, i) => i !== index);
    if (next.length > 0 && !next.some((i) => i.isFeatured)) {
      next[0] = { ...next[0], isFeatured: true };
    }
    updateItems(next);
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= value.items.length || from === to) return;
    const next = [...value.items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    updateItems(next);
  };

  const setFeatured = (index: number) => {
    updateItems(
      value.items.map((item, i) => ({
        ...item,
        isFeatured: i === index,
      }))
    );
  };

  const handleBulkImport = () => {
    const urls = bulkInput
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter((u) => u.length > 0);
    if (urls.length === 0) return;

    const added: BlogGalleryImage[] = urls.map((url, idx) => {
      const globalIndex = value.items.length + idx;
      return {
        url,
        alt: "",
        caption: null,
        order: globalIndex,
        isFeatured: value.items.length === 0 && idx === 0,
        size: globalIndex === 0 ? "large" : "small",
      };
    });

    updateItems([...value.items, ...added], true);
    setBulkInput("");
    setShowBulkAdd(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    const uploaded: BlogGalleryImage[] = [];
    const errors: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
        errors.push(`${file.name}: Unsupported format (use JPG, PNG, WebP, or AVIF).`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        errors.push(`${file.name}: File exceeds 8 MB limit.`);
        continue;
      }

      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/admin/media/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();

        if (!res.ok || !data.success || !data.url) {
          errors.push(`${file.name}: ${data.error || "Upload failed."}`);
          if (res.status === 503) break;
          continue;
        }

        const globalIndex = value.items.length + uploaded.length;
        uploaded.push({
          url: data.url,
          alt: "",
          caption: null,
          order: globalIndex,
          isFeatured: value.items.length === 0 && uploaded.length === 0,
          size: globalIndex === 0 ? "large" : "small",
          width: data.width ?? null,
          height: data.height ?? null,
        });
      } catch {
        errors.push(`${file.name}: Network error during upload.`);
      }
    }

    if (uploaded.length > 0) {
      updateItems([...value.items, ...uploaded], true);
    }
    if (errors.length > 0) {
      setUploadError(errors.join(" "));
    }

    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const openLibrary = async () => {
    setLibraryOpen(true);
    if (libraryItems.length > 0) return;

    setLibraryLoading(true);
    try {
      const res = await fetch("/api/admin/media/library");
      if (res.ok) {
        const data = await res.json();
        setLibraryItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      // Leave empty if fetch fails
    } finally {
      setLibraryLoading(false);
    }
  };

  const selectFromLibrary = (item: MediaLibraryItem) => {
    const isFirst = value.items.length === 0;
    updateItems(
      [
        ...value.items,
        {
          url: item.url,
          alt: "",
          caption: null,
          order: value.items.length,
          isFeatured: isFirst,
          size: isFirst ? "large" : "small",
        },
      ],
      true
    );
    setLibraryOpen(false);
  };

  const validPreviewCount = value.items.filter((i) => i.url && isValidImageUrl(i.url)).length;

  return (
    <div className="bg-white border border-slate-200/90 rounded-md p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Bento Gallery ({value.items.length})
            </h2>
            <button
              type="button"
              onClick={() => onChange({ ...value, enabled: !value.enabled })}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
                value.enabled
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {value.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{value.enabled ? "Enabled" : "Disabled"}</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload photographs, pick from existing media, or paste URLs. Drag items to reorder and provide unique alt text.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{isUploading ? "Uploading..." : "Upload Photos"}</span>
          </button>

          <button
            type="button"
            onClick={openLibrary}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Media Library</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBulkAdd(!showBulkAdd)}
            className="px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {showBulkAdd ? "Close Bulk URLs" : "Bulk URLs"}
          </button>

          {validPreviewCount > 0 && (
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{showPreview ? "Hide Preview" : "Preview Gallery"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={addEmptyItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-white bg-[var(--season-primary)] hover:bg-[var(--season-primary-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add URL</span>
          </button>
        </div>
      </div>

      {/* Layout Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-md px-3.5 py-2.5">
        <span className="text-xs font-medium text-slate-700">Gallery Layout</span>
        <div className="flex items-center flex-wrap gap-1.5">
          {(
            [
              { id: "bento", label: "Bento Grid – Default" },
              { id: "equal", label: "Equal Grid" },
              { id: "masonry", label: "Masonry Grid" },
            ] as Array<{ id: BlogGalleryLayout; label: string }>
          ).map((opt) => {
            const active = value.layout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...value, layout: opt.id })}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Upload error banner */}
      {uploadError && (
        <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div className="flex-1">{uploadError}</div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-amber-700 hover:text-amber-900 cursor-pointer"
            aria-label="Dismiss upload message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bulk URL Import */}
      {showBulkAdd && (
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <label className="block text-xs font-medium text-slate-700">
            Paste Image URLs (one per line or comma-separated)
          </label>
          <textarea
            rows={4}
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            placeholder="https://res.cloudinary.com/..."
            className="w-full bg-white border border-slate-200 rounded-md p-2.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[var(--season-primary)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBulkAdd(false)}
              className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleBulkImport}
              className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-[var(--season-primary)] hover:bg-[var(--season-primary-hover)] cursor-pointer"
            >
              Import URLs
            </button>
          </div>
        </div>
      )}

      {/* Live Preview */}
      {showPreview && validPreviewCount > 0 && (
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
          <BlogBentoGallery
            gallery={{ ...value, enabled: true }}
            heading="Live Gallery Preview"
          />
        </div>
      )}

      {/* Image Items List */}
      {value.items.length === 0 ? (
        <div className="py-8 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
          <ImageIcon className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-700">No Bento Gallery images added</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Upload photos, pick from the media library, or add image URLs to build an editorial gallery.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {value.items.map((item, index) => {
            const valid = Boolean(item.url && isValidImageUrl(item.url));
            return (
              <div
                key={`${index}-${item.url}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) {
                    moveItem(dragIndex, index);
                    setDragIndex(null);
                  }
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`flex flex-col lg:flex-row lg:items-center gap-3 p-3 bg-slate-50/70 border rounded-lg transition-colors ${
                  dragIndex === index
                    ? "border-[var(--season-primary)] bg-emerald-50/30"
                    : "border-slate-200/90"
                }`}
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>

                  <div className="w-20 h-14 rounded-md bg-white border border-slate-200 relative overflow-hidden shrink-0">
                    {valid ? (
                      <Image
                        src={item.url}
                        alt={item.alt || "Preview"}
                        fill
                        className="object-cover"
                        sizes="80px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                        {item.url ? "Invalid URL" : "Empty"}
                      </div>
                    )}
                    {item.isFeatured && (
                      <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-slate-900/75 text-white text-[9px] font-medium">
                        Featured
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 w-full">
                  <input
                    type="url"
                    value={item.url}
                    onChange={(e) => updateItem(index, { url: e.target.value })}
                    placeholder="https://res.cloudinary.com/..."
                    className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[var(--season-primary)]"
                  />
                  <input
                    type="text"
                    value={item.alt}
                    onChange={(e) => updateItem(index, { alt: e.target.value })}
                    placeholder="Descriptive alt text (required)"
                    className={`w-full bg-white border rounded-md px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[var(--season-primary)] ${
                      item.url && !item.alt.trim() ? "border-amber-300" : "border-slate-200"
                    }`}
                  />
                  <input
                    type="text"
                    value={item.caption || ""}
                    onChange={(e) => updateItem(index, { caption: e.target.value || null })}
                    placeholder="Caption (optional)"
                    className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[var(--season-primary)]"
                  />
                  {value.layout === "bento" && (
                    <select
                      value={item.size || (index === 0 ? "large" : "small")}
                      onChange={(e) =>
                        updateItem(index, { size: e.target.value as BentoTileSize })
                      }
                      aria-label="Bento tile size"
                      className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[var(--season-primary)]"
                    >
                      <option value="large">Large Feature</option>
                      <option value="medium">Medium Landscape</option>
                      <option value="small">Small Supporting</option>
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 self-end lg:self-center">
                  <button
                    type="button"
                    onClick={() => setFeatured(index)}
                    className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                      item.isFeatured
                        ? "bg-amber-50 border-amber-200 text-amber-600"
                        : "bg-white border-slate-200 text-slate-400 hover:text-amber-600"
                    }`}
                    title={item.isFeatured ? "Featured image" : "Set as featured image"}
                    aria-label="Set as featured image"
                  >
                    <Star className={`w-3.5 h-3.5 ${item.isFeatured ? "fill-amber-500" : ""}`} />
                  </button>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveItem(index, index - 1)}
                    className="p-1.5 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                    title="Move up"
                    aria-label="Move image up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === value.items.length - 1}
                    onClick={() => moveItem(index, index + 1)}
                    className="p-1.5 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                    title="Move down"
                    aria-label="Move image down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="p-1.5 rounded-md bg-white border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                    title="Remove image"
                    aria-label="Remove image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Existing Media Library Picker Modal */}
      {libraryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select image from media library"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Select from Existing Media</h3>
                <p className="text-xs text-slate-500">
                  Images currently used across WanderKashmir blogs and places
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close media library"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {libraryLoading ? (
                <div className="py-12 flex items-center justify-center text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading existing media...</span>
                </div>
              ) : libraryItems.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No existing media images found.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {libraryItems.map((media, idx) => (
                    <button
                      key={`${media.url}-${idx}`}
                      type="button"
                      onClick={() => selectFromLibrary(media)}
                      className="group text-left rounded-lg border border-slate-200 overflow-hidden hover:border-[var(--season-primary)] transition-colors cursor-pointer bg-slate-50"
                    >
                      <div className="relative aspect-[4/3] bg-slate-100">
                        <Image
                          src={media.url}
                          alt={media.label}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                          sizes="200px"
                        />
                      </div>
                      <div className="p-2">
                        <p className="text-[11px] font-medium text-slate-700 truncate">
                          {media.label}
                        </p>
                        <span className="text-[10px] uppercase tracking-wide text-slate-400">
                          {media.source}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
