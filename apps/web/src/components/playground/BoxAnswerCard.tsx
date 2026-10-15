import type { BoxAnswer, ProjectImage } from "@playjev/core";
import { useProject, useT } from "@/hooks";
import { Badge } from "@/components/ui/field";
import { CardShell, ConfidenceBadge, DebugDetails } from "./shared";

const EMPTY_IMAGES: Record<string, ProjectImage> = {};

/**
 * Box: bounding-box edges drawn over the first project image
 * (docs/jev/primitives/box.md response shape — edges are fractions of the
 * image size, measured from the top-left corner).
 */
export function BoxAnswerCard({ id, answer }: { id: string; answer: BoxAnswer }) {
  const t = useT();
  const images = useProject((s) => s.project.images ?? EMPTY_IMAGES);
  const first = Object.values(images)[0];
  const { top, bottom, left, right } = answer.box;
  const widthPct = Math.max(right - left, 0) * 100;
  const heightPct = Math.max(bottom - top, 0) * 100;

  return (
    <CardShell
      id={id}
      accent="bg-sky-500"
      right={<Badge tone="sky">{t("question.type.box")}</Badge>}
    >
      <div className="flex items-baseline gap-2">
        <span className="text-[11px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">{t("box.scoreLabel")}</span>
        <span className="ml-auto">
          <ConfidenceBadge confidence={answer.confidence} />
        </span>
      </div>

      {first ? (
        <div className="relative mt-2 overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70">
          <img
            src={`data:image/${first.format === "png" ? "png" : "jpeg"};base64,${first.dataBase64}`}
            alt={first.name}
            className="block max-h-64 w-full object-contain"
          />
          <div
            className="pointer-events-none absolute rounded-[2px] border-2 border-sky-500 bg-sky-500/10 dark:bg-sky-400/10"
            style={{
              left: `${left * 100}%`,
              top: `${top * 100}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
            }}
          />
        </div>
      ) : (
        <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">{t("box.noImage")}</p>
      )}

      <p className="mt-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
        {t("box.edges", {
          left: left.toFixed(3),
          top: top.toFixed(3),
          right: right.toFixed(3),
          bottom: bottom.toFixed(3),
        })}
      </p>
      <DebugDetails data={answer} />
    </CardShell>
  );
}
