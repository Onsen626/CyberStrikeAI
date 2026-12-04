"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { File as DocumentIcon } from "../../icons";
import { cn } from "./utils";
import { useShape } from "./shape-context";

// ─── Object URLs ──────────────────────────────────────────────────────────
// One blob URL per File while any thumbnail shows it: subscribing creates it,
// the last unsubscribe revokes it. Created at subscription rather than in a
// memo, so StrictMode's simulated unmount/remount revokes the URL and then
// mints a fresh one, instead of leaving a revoked `blob:` URL on screen.
const objectUrls = new Map<File, { url: string; users: number }>();

function subscribeObjectUrl(file: File) {
  let entry = objectUrls.get(file);
  if (!entry) {
    entry = { url: URL.createObjectURL(file), users: 0 };
    objectUrls.set(file, entry);
  }
  entry.users += 1;
  const held = entry;
  return () => {
    held.users -= 1;
    if (held.users === 0) {
      URL.revokeObjectURL(held.url);
      objectUrls.delete(file);
    }
  };
}

function useObjectUrl(file: File | null): string | null {
  const subscribe = useCallback(
    () => (file ? subscribeObjectUrl(file) : () => {}),
    [file]
  );
  return useSyncExternalStore(
    subscribe,
    () => (file ? (objectUrls.get(file)?.url ?? null) : null),
    () => null
  );
}

// ─── File thumbnail ───────────────────────────────────────────────────────
// Read-only square preview of a File. Images use object-cover via
// `URL.createObjectURL`; PDFs render the first page via pdfjs; while either is
// resolving a spinner is shown. Self-contained (outline + surface + sizing) so
// it can be reused both inside the composer's preview row and to render
// already-sent attachments in a chat transcript.
/** A file that lives at a URL: an attachment loaded back from a saved
 *  conversation, or one the assistant produced. The shape of the AI SDK's
 *  file part. */
interface RemoteFile {
  url: string;
  mediaType: string;
  filename?: string;
}

interface FileThumbnailProps {
  /** A File from an input, or a `{ url, mediaType }` file that lives at a
   *  URL. Remote images show; other remote types get the document glyph. */
  file: File | RemoteFile;
  /** Side length of the square thumbnail in pixels. */
  size: number;
  /** Explicit corner radius for a known nested inset. Defaults to the active
   *  shape's regular image/control radius. */
  radius?: number;
  className?: string;
}

function FileThumbnail({ file, size, radius, className }: FileThumbnailProps) {
  const shape = useShape();
  // Only a local File can be read: object URLs and the PDF render need its bytes.
  const local = "url" in file ? null : file;
  const type = local ? local.type : (file as RemoteFile).mediaType;
  const name = local
    ? local.name
    : ((file as RemoteFile).filename ?? "Attachment");
  // A remote media type may be the bare top-level segment ("image").
  const isImage = type === "image" || type.startsWith("image/");


  // The URL exists from the commit on, so the first render has none. That
  // one-frame "before URL" state is covered by the bg-accent (no fallback
  // icon shown for images), so the transition is visually clean.
  const objectUrl = useObjectUrl(isImage ? local : null);
  // A remote image can fail to load (an expired signed URL in a saved
  // conversation); a local object URL cannot. Remember the URL that failed
  // and fall back to the document glyph, as a failed PDF does.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const remoteUrl = !local && isImage ? (file as RemoteFile).url : null;
  const imageUrl = local
    ? objectUrl
    : remoteUrl !== failedUrl
      ? remoteUrl
      : null;

  const previewUrl = imageUrl;
  const isPending = isImage && local !== null && !imageUrl;

  return (
    <div
      className={cn(
        // Paint the hairline over the preview: unlike a border, it costs no
        // space, and pure neutral ink stays clean over every surface tint.
        "relative shrink-0 overflow-hidden bg-accent outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10",
        shape.bg,
        className
      )}
      style={{
        width: size,
        height: size,
        // Keep className radius overrides working at the default. Inline
        // geometry is reserved for an explicit nested-radius calculation.
        ...(radius == null ? {} : { borderRadius: radius }),
      }}
    >
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt={name}
          onError={() => {
            if (remoteUrl) setFailedUrl(remoteUrl);
          }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : isPending ? (
        // Circular spinner while we wait for the preview to be ready.
        // Used for both images (brief URL-creation gap) and PDFs (longer
        // pdfjs render). The thin ring is mostly subtle (border-border)
        // with one quadrant accented (border-t-muted-foreground) so the
        // `animate-spin` rotation reads as a moving arc.
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="w-6 h-6 rounded-full border-2 border-border border-t-muted-foreground animate-spin"
            aria-label="Loading preview"
            role="status"
          />
        </div>
      ) : (
        // Generic document glyph for files with no renderable preview.
        // Inline SVG (not the icon system) so the thumbnail stays
        // self-contained for registry consumers.
        <div
          className="absolute inset-0 flex items-center justify-center text-muted-foreground"
          role="img"
          aria-label={name}
        >
          <DocumentIcon size={Math.round(size * 0.42)} />
        </div>
      )}
    </div>
  );
}

export { FileThumbnail };
export type { FileThumbnailProps, RemoteFile };
