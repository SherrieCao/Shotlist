import { useState } from 'react';

/**
 * The iterate-on-a-preview surface: shows the image larger, optional variant
 * switcher (shots), a Regenerate (new variant) button, and a feedback input
 * that steers a fresh variant ("describe a change…").
 */
export function PreviewPopover({
  imageUrl,
  busy,
  variants,
  onRegenerate,
  onFeedback,
  onClose,
}: {
  imageUrl?: string;
  busy: boolean;
  variants?: { count: number; active: number; onSelect: (i: number) => void };
  onRegenerate: () => void;
  onFeedback: (text: string) => void;
  onClose: () => void;
}) {
  const [feedback, setFeedback] = useState('');

  const submitFeedback = () => {
    const text = feedback.trim();
    if (text) {
      onFeedback(text);
      setFeedback('');
    }
  };

  return (
    <div className="preview-pop" contentEditable={false} onMouseLeave={onClose}>
      <div className="preview-pop-img">
        {imageUrl ? <img src={imageUrl} alt="preview" /> : <span className="preview-pop-empty">no preview yet</span>}
      </div>

      {variants && variants.count > 1 && (
        <div className="preview-variants">
          {Array.from({ length: variants.count }).map((_, i) => (
            <button
              key={i}
              className={`variant-dot ${i === variants.active ? 'active' : ''}`}
              title={`Variant ${i + 1}`}
              onMouseDown={(e) => {
                e.preventDefault();
                variants.onSelect(i);
              }}
            />
          ))}
        </div>
      )}

      <div className="preview-pop-actions">
        <button
          disabled={busy}
          onMouseDown={(e) => {
            e.preventDefault();
            onRegenerate();
          }}
        >
          {busy ? 'Generating…' : '↻ Regenerate'}
        </button>
      </div>

      <div className="preview-feedback">
        <input
          value={feedback}
          placeholder="describe a change…"
          onChange={(e) => setFeedback(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submitFeedback();
            }
          }}
        />
        <button
          disabled={busy || !feedback.trim()}
          onMouseDown={(e) => {
            e.preventDefault();
            submitFeedback();
          }}
        >
          Apply
        </button>
      </div>
    </div>
  );
}
