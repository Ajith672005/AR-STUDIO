import { RATIOS, ratioLabel, ratioToNumber } from '../lib/constants';
import { ArrowDoodle } from './Sketches';

function RatioGlyph({ ratio, active }) {
  const value = ratioToNumber(ratio);
  const isPortrait = value < 1;
  const max = 26;
  const width = isPortrait ? max * value : max;
  const height = isPortrait ? max : max / value;
  return (
    <span className="flex h-11 w-11 items-center justify-center" aria-hidden="true">
      <span
        className={`block border transition-colors ${active ? 'border-ink bg-sun/80' : 'border-[#b7a48c] bg-paper'}`}
        style={{ width, height }}
      />
    </span>
  );
}

export default function AspectRatioSelector({ value, detected, onSelect, disabled = false }) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="overline">AR frame</p>
          <p className="mt-1 text-xs text-muted">
            {detected
              ? `Detected ${ratioLabel(detected)} on the image. Change it if you want a different crop.`
              : 'Choose one of the four proportions supported by AR STUDIO.'}
          </p>
        </div>
        <span className="hand text-lg text-clay/90">exactly four</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {RATIOS.map((ratio) => {
          const active = ratio.value === value;
          return (
            <button
              key={ratio.value}
              type="button"
              onClick={() => onSelect(ratio.value)}
              disabled={disabled}
              aria-pressed={active}
              className={`flex items-center gap-2 border px-3 py-2.5 text-left transition-colors disabled:opacity-50 ${
                active ? 'border-ink bg-[#fbf4dc]' : 'border-line bg-paper hover:border-[#b7a48c]'
              }`}
              style={{ borderRadius: 4 }}
            >
              <RatioGlyph ratio={ratio.value} active={active} />
              <span>
                <span className="block text-xs font-semibold">{ratio.short}</span>
                <span className="block text-[10px] text-muted">{ratio.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-start gap-2">
        <ArrowDoodle className="mt-[-4px] h-6 w-14 shrink-0 text-clay/70" />
        <p className="text-[10px] leading-relaxed text-muted">
          The video plane takes the same shape as the final image. A 16:9 image always gets a 16:9 AR frame.
        </p>
      </div>
    </div>
  );
}
