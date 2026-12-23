/** History state that lets the replay page's back button return to the page the link was on. */
export function replayLinkState() {
  return { replayReturnTo: `${window.location.pathname}${window.location.search}` }
}
