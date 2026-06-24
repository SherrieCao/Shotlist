import { useState } from 'react';
import { readAsDataUri } from '../upload';

/** A real video URL (not the Mock SVG poster, which is a data:image). */
function isRealVideo(url: string | undefined): boolean {
  return Boolean(url) && !url!.startsWith('data:image');
}

/**
 * The iterate-on-a-preview surface: shows the media (real video if present, else
 * image), an optional variant switcher (shots), Regenerate, a feedback input,
 * and an optional Upload (use an existing photo/clip as a reference / result).
 */
export function PreviewPopover({
  imageUrl,
  videoUrl,
  busy,
  variants,
  onRegenerate,
  onFeedback,
  onUpload,
  uploadAccept = 'image/*',
  onClose,
}: {
  imageUrl?: string;
  videoUrl?: string;
  busy: boolean;
  variants?: { count: number; active: number; onSelect: (i: number) => void };
  onRegenerate: () => void;
  onFeedback: (text: string) => void;
  onUpload?: (dataUri: string, kind: 'image' | 'video') => void;
  uploadAccept?: string;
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
        {isRealVideo(videoUrl) ? (
          <video src={videoUrl} controls />
        ) : imageUrl ? (
          <img src={imageUrl} alt="preview" />
        ) : (
          <span className="preview-pop-empty">no preview yet</span>
        )}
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
        {onUpload && (
          <label className="preview-upload">
            Upload
            <input
              type="file"
              accept={uploadAccept}
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const dataUri = await readAsDataUri(file);
                onUpload(dataUri, file.type.startsWith('video/') ? 'video' : 'image');
                e.target.value = '';
              }}
            />
          </label>
        )}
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
