// Per tab and gone with it: a convenience for one working session, so nothing is kept for later.
const KEY = 'atlas:analyses-place'
const SECTION = '/analyses'

/** Where the analyses section was left in this tab: the list or the last analysis open. */
export function rememberPlace(pathname: string, search: string) {
  if (!pathname.startsWith(SECTION) || pathname.endsWith('/new')) return
  try {
    sessionStorage.setItem(KEY, pathname + search)
  } catch {
    /* storage unavailable: the link goes to the list */
  }
}

/**
 * Where a nav link leads: from elsewhere the analyses section opens where it was left; inside it,
 * its link goes to the list.
 */
export function navTarget(path: string, pathname: string) {
  if (path !== SECTION || pathname.startsWith(SECTION)) return path
  try {
    return sessionStorage.getItem(KEY) ?? path
  } catch {
    return path
  }
}
