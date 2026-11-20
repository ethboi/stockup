import { Suspense } from "react";
import { Creator } from "./Creator";

export default function CreatorPage() {
  return (
    <Suspense>
      <Creator />
    </Suspense>
  );
}
