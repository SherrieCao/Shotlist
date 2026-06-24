import { useState } from 'react';
import { findShotInDoc, useStore } from '../store';
import { readAsDataUri } from '../upload';
import { videoPreset } from '../videoPresets';

/** A real video URL (not the Mock SVG poster, which is a data:image). */
function isRealVideo(url: string | undefined): boolean {
  return Boolean(url) && !url!.startsWith('data:image');
}

/**
 * Dual-pane shot preview: First frame (image) and Video, side by side. Each is
 * independently (re)generable; the Video pane is disabled until a first frame
 * exists (video animates that frame). Image regenerate adds a variant; image
 * upload/Video write the active variant.
 */
export function ShotPreviewPopover({ shotId, onClose }: { shotId: string; onClose: () => void }) {
  const shot = useStore((s) => findShotInDoc(s.doc, shotId));
  const busy = useStore((s) => s.busy[shotId] ?? false);
  const regenerateShot = useStore((s) => s.regenerateShot);
  const generateVideo = useStore((s) => s.generateVideo);
  const setActiveVariant = useStore((s) => s.setActiveVariant);
  const setShotMedia = useStore((s) => s.setShotMedia);
  const videoModel = useStore((s) => s.doc?.pipelineConfig.video?.model ?? '');
  const defaultRes = useStore((s) => s.videoResolution);
  const defaultDur = useStore((s) => s.videoDuration);
  const setVideoResolution = useStore((s) => s.setVideoResolution);
  const setVideoDuration = useStore((s) => s.setVideoDuration);
  const [feedback, setFeedback] = useState('');
  const [res, setRes] = useState(defaultRes);
  const [dur, setDur] = useState(defaultDur);

  if (!shot) return null;
  const variant = shot.variants[shot.activeVariant];
  const imageUrl = variant?.imageUrl;
  const videoUrl = variant?.videoUrl;
  const hasImage = Boolean(imageUrl);

  const preset = videoPreset(videoModel);
  const resolutions = preset.resolutions.includes(res) ? preset.resolutions : [res, ...preset.resolutions];
  const durations = preset.durations.includes(dur) ? preset.durations : [dur, ...preset.durations];

  const submitFeedback = () => {
    const t = feedback.trim();
    if (t) {
      void regenerateShot(shotId, 'image', t);
      setFeedback('');
    }
  };

  const runVideo = () => {
    setVideoResolution(res); // remember as the default for next time
    setVideoDuration(dur);
    void generateVideo(shotId, { resolution: res, duration: dur });
  };

  return (
    <div className="shot-pop" contentEditable={false} onMouseLeave={onClose}>
      <div className="shot-pop-panes">
        <div className="shot-pane">
          <div className="shot-pane-title">First frame</div>
          <div className="pane-media">
            {imageUrl ? <img src={imageUrl} alt="first frame" /> : <span className="pane-empty">none yet</span>}
          </div>
          {shot.variants.length > 1 && (
            <div className="preview-variants">
              {shot.variants.map((_, i) => (
                <button
                  key={i}
                  className={`variant-dot ${i === shot.activeVariant ? 'active' : ''}`}
                  title={`Variant ${i + 1}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setActiveVariant(shotId, i);
                  }}
                />
              ))}
            </div>
          )}
          <div className="pane-actions">
            <button
              disabled={busy}
              onMouseDown={(e) => {
                e.preventDefault();
                void regenerateShot(shotId, 'image');
              }}
            >
              {busy ? '…' : '↻ Regenerate'}
            </button>
            <label className="preview-upload">
              Upload
              <input
                type="file"
                accept="image/*,video/*"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const uri = await readAsDataUri(file);
                  setShotMedia(shotId, uri, file.type.startsWith('video/') ? 'video' : 'image');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        <div className="shot-pane">
          <div className="shot-pane-title">Video</div>
          <div className="pane-media">
            {isRealVideo(videoUrl) ? (
              <video src={videoUrl} controls />
            ) : (
              <span className="pane-empty">{hasImage ? 'not generated yet' : 'needs a first frame'}</span>
            )}
          </div>
          <div className="pane-actions">
            <select value={res} disabled={!hasImage} onChange={(e) => setRes(e.target.value)} title="Fidelity">
              {resolutions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select value={dur} disabled={!hasImage} onChange={(e) => setDur(e.target.value)} title="Length">
              {durations.map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
            <button
              disabled={busy || !hasImage}
              title={hasImage ? '' : 'Generate the first frame first'}
              onMouseDown={(e) => {
                e.preventDefault();
                runVideo();
              }}
            >
              {busy ? '…' : isRealVideo(videoUrl) ? '↻ Regenerate' : '▶ Generate video'}
            </button>
          </div>
        </div>
      </div>

      <div className="preview-feedback">
        <input
          value={feedback}
          placeholder="describe a change to the frame…"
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
