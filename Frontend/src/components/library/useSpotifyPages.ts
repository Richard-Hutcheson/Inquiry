import { useEffect, useState } from "react";
import type { GetPage } from "@/lib/spotify-library";

export function useSpotifyPages<T>(
  token: string,
  firstPage: string | null,
  getPage: GetPage<T>,
  searchAll: boolean,
) {
  const [items, setItems] = useState<T[]>([]);
  const [next, setNext] = useState(firstPage);
  const [total, setTotal] = useState<number>();
  const [requested, setRequested] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const loading = Boolean(next && !error && (requested || searchAll));

  useEffect(() => {
    if (!next || !loading) return;
    const controller = new AbortController();
    void getPage(token, next, controller.signal).then((page) => {
      if (controller.signal.aborted) return;
      setItems((current) => [...current, ...page.items]);
      setNext(page.next === next ? null : page.next);
      setTotal(page.total);
      setRequested(false);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason : new Error("Could not load this page from Spotify."));
      }
    });
    return () => controller.abort();
  }, [getPage, loading, next, token]);

  return {
    items,
    total,
    hasMore: Boolean(next),
    loading,
    error,
    loadMore: () => {
      setError(null);
      setRequested(true);
    },
  };
}
