import { FeedView } from "@/components/FeedView";
import { APP, pageMeta } from "@/lib/seo";

// The screens are drawn in the browser, once the visitor's wallet, language
// and the live market are known (see components/Providers). The server sends
// only an empty frame, so there is nothing here for Next to check ahead of a
// navigation.
export const instant = false;

export const metadata = pageMeta({ title: "PopChing: short videos about stocks, one clip per screen", url: `${APP}/` });

export default function Home() {
  return <FeedView />;
}
