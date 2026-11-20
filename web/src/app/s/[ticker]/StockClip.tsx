"use client";

import { useParams } from "next/navigation";
import { FeedView } from "@/components/FeedView";

export function StockClip() {
  const { ticker } = useParams<{ ticker: string }>();
  return <FeedView startTicker={ticker?.toUpperCase()} />;
}
