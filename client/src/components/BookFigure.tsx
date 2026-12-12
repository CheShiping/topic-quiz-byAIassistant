import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/** 原书插图：题库里的图直接搬过来，点开看大图 */
export function BookFigure({
  src,
  caption,
  w,
  h,
}: {
  src: string;
  caption: string;
  w?: number;
  h?: number;
}) {
  const [open, setOpen] = useState(false);
  const url = src.startsWith("/") ? src : `/${src}`;

  return (
    <>
      <figure className="mt-2 overflow-hidden rounded-[8px] border border-hairline bg-white">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="block w-full cursor-zoom-in"
          aria-label={`放大查看：${caption}`}
        >
          <img
            src={url}
            alt={caption}
            width={w}
            height={h}
            loading="lazy"
            className="w-full"
          />
        </button>
        <figcaption className="border-t border-hairline-soft px-2.5 py-1.5 text-[11.5px] text-muted-ink">
          {caption}
        </figcaption>
      </figure>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[min(96vw,900px)] p-2">
          <DialogTitle className="sr-only">{caption}</DialogTitle>
          <div className="max-h-[82vh] overflow-auto">
            <img src={url} alt={caption} className="w-full" />
          </div>
          <p className="px-1 pt-1.5 text-[11.5px] text-muted-ink">{caption}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
