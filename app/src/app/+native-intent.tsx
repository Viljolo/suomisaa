import { widgetLinkToRoute } from "../widgetLink";

/** Rewrites widget / control deep links (e.g. suomisaa://open) on cold and warm start. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return widgetLinkToRoute(path);
}
