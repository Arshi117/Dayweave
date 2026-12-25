import { Ctl, G } from './glyphs'

/** The first run on Windows: how to keep the icon out of the ^ list. */
export const IconHint = ({ onClose }: { onClose: () => void }) => (
  <section className="week first1" role="note" aria-label="使用提示">
    <span className="flyout">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.6" />
        <path d="M8 4.7V8l2.3 1.5" />
      </svg>
    </span>
    <svg className="to" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 12h15M14 7l5 5-5 5" />
    </svg>
    <p>把小图标从 ^ 里拖到任务栏上</p>
    <Ctl name="知道了" onClick={onClose}>
      {G.x}
    </Ctl>
  </section>
)
