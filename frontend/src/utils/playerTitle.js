// A13: react-player 3 renders YouTube in a <youtube-video> element whose
// iframe lives in a shadow root and has no title. Give it one so screen
// readers can say what the frame is.
export function titlePlayerFrame(player, title) {
  const frame = player?.shadowRoot?.querySelector("iframe") ?? player?.querySelector?.("iframe");
  if (frame && title) frame.setAttribute("title", `${title} trailer`);
}
