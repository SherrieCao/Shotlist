import { useState } from 'react';
import { useStore } from '../store';

/** Hover-revealed insert affordance between blocks (progressive disclosure). */
export function InsertRow({ afterBlockId }: { afterBlockId: string }) {
  const [open, setOpen] = useState(false);
  const insertShotAfter = useStore((s) => s.insertShotAfter);
  const insertHeadingAfter = useStore((s) => s.insertHeadingAfter);

  return (
    <div className="insert-row">
      <button className="insert-btn" onClick={() => setOpen((v) => !v)}>
        + add
      </button>
      {open && (
        <div className="insert-menu" onMouseLeave={() => setOpen(false)}>
          <button
            onClick={() => {
              insertShotAfter(afterBlockId);
              setOpen(false);
            }}
          >
            🎬 Shot
          </button>
          <button
            onClick={() => {
              insertHeadingAfter(afterBlockId);
              setOpen(false);
            }}
          >
            # Heading
          </button>
        </div>
      )}
    </div>
  );
}
