import Link from "next/link";

export const NotFoundPage = () => {
  return (
    <main>
      <h1>Page not found</h1>
      <Link href="/">Back to home</Link>
    </main>
  );
};
