import { useMemo } from "react";
import { Copy, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  findUsedRefs,
  formatBytes,
  imageDataUrl,
  imageFileBytes,
  parseDataUrl,
  serializeRequest,
  uniqueImageRef,
  type ProjectImage,
} from "@playjev/core";
import { projectStore, useProject, useT } from "@/hooks";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/field";
import { copyText } from "@/lib/adapters";
import { cn } from "@/lib/utils";
import { IconBtn } from "@/components/questions/QuestionCard";

/**
 * Project image library. Images are embedded in the project file and sent as
 * the request's top-level `assets` map (docs/jev/images.md); the reference id
 * is written as text wherever the image belongs.
 */
const EMPTY_IMAGES: Record<string, ProjectImage> = {};

export function ImagesPane({ className }: { className?: string }) {
  const t = useT();
  // NOTE: the `?? EMPTY_IMAGES` fallback must be a stable reference — a fresh
  // `{}` literal would make the zustand selector return a new object every
  // render and loop forever.
  const images = useProject((s) => s.project.images ?? EMPTY_IMAGES);
  const project = useProject((s) => s.project);
  const refs = Object.keys(images);
  const used = useMemo(
    () => findUsedRefs(serializeRequest(project), refs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, refs.join(",")]
  );

  const onPick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg";
    input.multiple = true;
    input.onchange = () => {
      for (const file of input.files ?? []) void importFile(file);
    };
    input.click();
  };

  const importFile = (file: File) =>
    new Promise<void>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = typeof reader.result === "string" ? parseDataUrl(reader.result) : null;
        if (!parsed) {
          toast.error(t("images.invalidFormat", { name: file.name }));
          resolve();
          return;
        }
        const img = new Image();
        img.onload = () => {
          const store = projectStore.getState();
          const ref = uniqueImageRef(store.project);
          store.addImage({
            ref,
            name: file.name,
            format: parsed.format,
            dataBase64: parsed.dataBase64,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
          resolve();
        };
        img.onerror = () => {
          toast.error(t("images.readError", { name: file.name }));
          resolve();
        };
        img.src = reader.result as string;
      };
      reader.onerror = () => {
        toast.error(t("images.readError", { name: file.name }));
        resolve();
      };
      reader.readAsDataURL(file);
    });

  return (
    <section className={cn("flex flex-col", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 px-3 py-2">
        <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">{t("images.title")}</h2>
        <Button size="sm" variant="outline" onClick={onPick}>
          <ImagePlus size={14} /> {t("images.add")}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <p className="mb-2 text-xs text-zinc-400 dark:text-zinc-500">{t("images.hint")}</p>
        {refs.length === 0 && <p className="text-sm text-zinc-400 dark:text-zinc-500">{t("images.empty")}</p>}
        <div className="flex flex-col gap-2">
          {refs.map((ref) => (
            <ImageRow key={ref} refId={ref} image={images[ref]!} referenced={used.has(ref)} />
          ))}
        </div>
      </div>
    </section>
  );
}

function ImageRow({ refId, image, referenced }: { refId: string; image: ProjectImage; referenced: boolean }) {
  const t = useT();
  const actions = projectStore.getState();
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2">
      <img
        src={imageDataUrl(image)}
        alt={image.name}
        className="h-12 w-12 shrink-0 rounded border border-zinc-100 dark:border-zinc-800 object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300" title={image.name}>
          {image.name}
        </span>
        <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400" title={refId}>
          {refId}
        </span>
        <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
          {t("images.dims", { width: image.width, height: image.height, size: formatBytes(imageFileBytes(image)) })}
          {!referenced && (
            <>
              {" · "}
              <Badge tone="amber">{t("images.unreferenced")}</Badge>
            </>
          )}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <IconBtn
          title={t("images.copyRef")}
          onClick={async () => {
            if (await copyText(refId)) toast.success(t("toast.copied"));
          }}
        >
          <Copy size={13} />
        </IconBtn>
        <IconBtn title={t("images.delete")} destructive onClick={() => actions.removeImage(refId)}>
          <Trash2 size={13} />
        </IconBtn>
      </div>
    </div>
  );
}
