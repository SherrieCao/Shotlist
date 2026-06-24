import type { DocumentNode } from '@shotlist/core';
import { useStore } from '../store';

const IMAGE_PRICE = 0.04;
const VIDEO_PRICE = 3.2;

function tally(doc: DocumentNode | null): { images: number; videos: number } {
  let images = 0;
  let videos = 0;
  for (const block of doc?.children ?? []) {
    if (block.type !== 'paragraph') continue;
    for (const inline of block.inlines) {
      if (inline.type !== 'shot') continue;
      for (const v of inline.variants) {
        if (v.imageUrl) images++;
        if (v.videoUrl) videos++;
      }
    }
  }
  for (const def of doc?.definitions ?? []) {
    for (const v of def.visual ?? []) if (v.imageUrl) images++;
  }
  return { images, videos };
}

/** A small cost tally (toggled from Settings). Estimated against mock pricing. */
export function CostMonitor() {
  const doc = useStore((s) => s.doc);
  const { images, videos } = tally(doc);
  const total = images * IMAGE_PRICE + videos * VIDEO_PRICE;

  return (
    <div className="cost-monitor">
      <div>
        Images: {images} (${(images * IMAGE_PRICE).toFixed(2)})
      </div>
      <div>
        Videos: {videos} (${(videos * VIDEO_PRICE).toFixed(2)})
      </div>
      <div className="cost-total">Total: ${total.toFixed(2)}</div>
      <div className="cost-note">estimate · mock pricing</div>
    </div>
  );
}
