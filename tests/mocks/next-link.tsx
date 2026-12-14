import type { ComponentProps } from "react";

// `next/link` needs the App Router. In component tests a plain anchor stands in, keeping `href` and
// every prop (click handlers included); `tests/setup.ts` stops it from leaving the test page.
const Link = (props: ComponentProps<"a">) => <a {...props} />;

export default Link;
