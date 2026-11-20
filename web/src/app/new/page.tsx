import { Suspense } from "react";
import { NewCall } from "./NewCall";

// The screens are drawn in the browser, once the visitor's wallet, language
// and the live market are known (see components/Providers). The server sends
// only an empty frame, so there is nothing here for Next to check ahead of a
// navigation.
export const instant = false;

export default function NewCallPage() {
  return (
    <Suspense>
      <NewCall />
    </Suspense>
  );
}
