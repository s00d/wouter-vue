/**
 * What the browser does on back/forward: the URL changes without
 * pushState/replaceState, then `popstate` fires. Portable across happy-dom
 * versions (some do not implement history traversal).
 */
export function traverse(url: string): void {
  ;(window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL(
    new URL(url, location.href).href
  )
  dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
}
