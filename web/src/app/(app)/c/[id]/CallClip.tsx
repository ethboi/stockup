"use client";

import { useParams } from "next/navigation";
import { FeedView } from "@/components/FeedView";

export function CallClip() {
  const { id } = useParams<{ id: string }>();
  return <FeedView startCall={Number(id) || undefined} />;
}
