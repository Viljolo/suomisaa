import { Redirect, useLocalSearchParams } from "expo-router";

/** Fallback route for suomisaa://open: shows the main weather screen, keeping params. */
export default function OpenRoute() {
  const params = useLocalSearchParams<Record<string, string>>();
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, String(x)] as [string, string]) : v == null ? [] : [[k, String(v)] as [string, string]])),
  ).toString();
  return <Redirect href={query ? `/?${query}` : "/"} />;
}
