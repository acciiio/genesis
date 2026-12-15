import { buttonVariants } from "@acciiio/ui/button";
import { Result } from "@acciiio/ui/result";
import Link from "next/link";

export const NotFoundPage = () => {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <Result
        variant="info"
        title={<h1 className="text-2xl font-semibold">Page not found</h1>}
        description="Check the address or return to the home page."
      >
        <Link href="/" className={buttonVariants()}>
          Back to home
        </Link>
      </Result>
    </main>
  );
};
