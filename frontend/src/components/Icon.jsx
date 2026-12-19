// O9: the 8 icons the app uses, as inline SVG, replacing the Font Awesome
// 5.5 stylesheet and web fonts from a CDN. Icons are 1em square and use the
// text color, like the font icons did, so existing font-size/color rules on
// their classes still apply. They're decorative: every control that shows
// one has its own accessible name.
const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" };

const ICONS = {
  search: (
    <g {...STROKE}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </g>
  ),
  close: <path {...STROKE} d="M6 6l12 12M18 6 6 18" />,
  "angle-left": <path {...STROKE} d="M15 5l-7 7 7 7" />,
  "angle-right": <path {...STROKE} d="M9 5l7 7-7 7" />,
  "caret-down": <path fill="currentColor" d="M5 9h14l-7 8z" />,
  "caret-up": <path fill="currentColor" d="M5 15h14l-7-8z" />,
  "thumbs-up": (
    <path
      fill="currentColor"
      d="M2 10h4v11H2zM8 21V10l4.2-7.4a1.7 1.7 0 0 1 3.1 1.2L14.6 9H20a2 2 0 0 1 2 2.3l-1.3 8A2 2 0 0 1 18.7 21z"
    />
  ),
  "thumbs-down": (
    <path
      fill="currentColor"
      d="M2 14h4V3H2zM8 3v11l4.2 7.4a1.7 1.7 0 0 0 3.1-1.2L14.6 15H20a2 2 0 0 0 2-2.3l-1.3-8A2 2 0 0 0 18.7 3z"
    />
  ),
};

function Icon({ name, className }) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
export default Icon;
