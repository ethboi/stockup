import { Suspense } from "react";
import { NewCall } from "./NewCall";

export default function NewCallPage() {
  return (
    <Suspense>
      <NewCall />
    </Suspense>
  );
}
