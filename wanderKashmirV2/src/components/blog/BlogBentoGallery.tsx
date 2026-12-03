"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, Maximize2 } from "lucide-react";
import { BlogBentoGalleryConfig, BlogGalleryImage } from "@/lib/blog/galleryValidation";
import { isValidImageUrl } from "@/lib/places/galleryValidation";

interface BlogBentoGalleryProps {
  gallery: BlogBentoGalleryConfig;
  heading?: string;
  showHeading?: boolean;
  isHero?: boolean;
}

function getOrderedGalleryItems(items: BlogGalleryImage[]): BlogGalleryImage[] {
  const valid = items.filter((item) => Boolean(item.url && isValidImageUrl(item.url)));
  return [...valid].sort((a, b) => {
    if (a.isFeatured && !b.isFeatured) return -1;
    if (!a.isFeatured && b.isFeatured) return 1;
    return (a.order ?? 0) - (b.order ?? 0);
  });
}

function getBentoTileClasses(item: BlogGalleryImage, index: number): string {
  const size = item.size || (index === 0 ? "large" : index < 3 ? "medium" : "small");
  if (size === "large") {
    return "col-span-2 md:col-span-4 md:row-span-2 h-[220px] sm:h-[260px] md:h-auto";
  }
  if (size === "medium") {
    return "col-span-2 sm:col-span-1 md:col-span-2 md:row-span-1 h-[170px] md:h-auto";
  }
  return "col-span-1 md:col-span-2 md:row-span-1 h-[155px] md:h-auto";
}

export default function BlogBentoGallery({
  gallery,
  heading = "Photo Gallery",
  showHeading = true,
  isHero = false,
}: BlogBentoGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const orderedItems = gallery.enabled ? getOrderedGalleryItems(gallery.items) : [];

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);

  const nextImage = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null || orderedItems.length === 0 ? null : (prev + 1) % orderedItems.length
    );
  }, [orderedItems.length]);

  const prevImage = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null || orderedItems.length === 0
        ? null
        : (prev - 1 + orderedItems.length) % orderedItems.length
    );
  }, [orderedItems.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeLightbox();
      } else if (e.key === "ArrowRight") {
        nextImage();
      } else if (e.key === "ArrowLeft") {
        prevImage();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, closeLightbox, nextImage, prevImage]);

  if (!gallery.enabled || orderedItems.length === 0) {
    return null;
  }

  const activeItem = lightboxIndex !== null ? orderedItems[lightboxIndex] : null;

  return (
    <section aria-label={heading} className={isHero ? "mb-8" : "my-10"}>
      {showHeading && (
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-display">{heading}</h2>
          <span className="text-xs font-medium text-slate-500">
            {orderedItems.length} photo{orderedItems.length === 1 ? "" : "s"}
          </span>
        </div>
      )}

      {/* Layout 1: Bento Grid (Default) */}
      {gallery.layout === "bento" && (
        <div className="grid grid-cols-2 md:grid-cols-6 md:auto-rows-[185px] gap-3">
          {orderedItems.map((item, idx) => (
            <figure
              key={`${item.url}-${idx}`}
              className={`group relative rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-xs ${getBentoTileClasses(
                item,
                idx
              )}`}
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx)}
                aria-label={`View image: ${item.alt || `Photo ${idx + 1}`}`}
                className="absolute inset-0 w-full h-full block text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <Image
                  src={item.url}
                  alt={item.alt}
                  fill
                  priority={isHero && idx === 0}
                  loading={isHero && idx === 0 ? undefined : "lazy"}
                  sizes={
                    item.size === "large" || idx === 0
                      ? "(max-width: 768px) 100vw, 66vw"
                      : "(max-width: 768px) 50vw, 33vw"
                  }
                  className="object-cover object-center group-hover:scale-103 transition-transform duration-500 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity" />
                <span className="absolute top-3 right-3 p-1.5 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>
                {item.caption && (
                  <figcaption className="absolute bottom-0 inset-x-0 px-3.5 py-2.5 text-xs text-white/95 font-medium bg-gradient-to-t from-black/75 via-black/40 to-transparent line-clamp-2">
                    {item.caption}
                  </figcaption>
                )}
              </button>
            </figure>
          ))}
        </div>
      )}

      {/* Layout 2: Equal Grid */}
      {gallery.layout === "equal" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {orderedItems.map((item, idx) => (
            <figure
              key={`${item.url}-${idx}`}
              className="group rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs flex flex-col"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx)}
                aria-label={`View image: ${item.alt || `Photo ${idx + 1}`}`}
                className="relative w-full aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <Image
                  src={item.url}
                  alt={item.alt}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover object-center group-hover:scale-103 transition-transform duration-500 ease-out"
                />
                <span className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>
              </button>
              {item.caption && (
                <figcaption className="px-3.5 py-2.5 text-xs text-slate-600 leading-snug">
                  {item.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      {/* Layout 3: Masonry Grid */}
      {gallery.layout === "masonry" && (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-3.5 space-y-3.5">
          {orderedItems.map((item, idx) => {
            const width = item.width && item.width > 0 ? item.width : 1200;
            const height = item.height && item.height > 0 ? item.height : 900;
            return (
              <figure
                key={`${item.url}-${idx}`}
                className="break-inside-avoid group rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`View image: ${item.alt || `Photo ${idx + 1}`}`}
                  className="relative w-full block bg-slate-100 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <Image
                    src={item.url}
                    alt={item.alt}
                    width={width}
                    height={height}
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="w-full h-auto object-cover group-hover:scale-103 transition-transform duration-500 ease-out"
                  />
                  <span className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </button>
                {item.caption && (
                  <figcaption className="px-3.5 py-2.5 text-xs text-slate-600 leading-snug">
                    {item.caption}
                  </figcaption>
                )}
              </figure>
            );
          })}
        </div>
      )}

      {/* Accessible Lightbox Modal */}
      {activeItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image gallery lightbox"
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLightbox();
          }}
        >
          <button
            type="button"
            onClick={closeLightbox}
            className="absolute top-4 right-4 z-50 p-2.5 rounded-full bg-white/10 hover:bg-white/25 text-white cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Close lightbox"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="relative w-full max-w-5xl h-[68vh] sm:h-[78vh]">
            <Image
              src={activeItem.url}
              alt={activeItem.alt}
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>

          {orderedItems.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevImage}
                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/25 text-white cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={nextImage}
                className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/25 text-white cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Next photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div className="mt-3 max-w-3xl text-center space-y-1.5">
            {activeItem.caption && (
              <p className="text-sm text-white/90 font-medium">{activeItem.caption}</p>
            )}
            <div className="inline-block text-white/80 text-xs font-semibold bg-white/10 px-3 py-1 rounded-full">
              {lightboxIndex + 1} / {orderedItems.length}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
