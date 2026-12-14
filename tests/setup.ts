import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

configure({ asyncUtilTimeout: 3000 });

// Links render as plain anchors in component tests (tests/mocks/next-link.tsx). React handlers still
// run; only the browser's own navigation, which would unload the test page, is cancelled.
document.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest("a[href]")) {
    event.preventDefault();
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // The sidebar remembers its state in a cookie; start every test from a clean document.
  // biome-ignore lint/suspicious/noDocumentCookie: clearing the cookie the sidebar writes
  document.cookie = "sidebar_state=; max-age=0; path=/";
});
