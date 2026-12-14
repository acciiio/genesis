import { vi } from "vitest";

// The current path, set per test with `vi.mocked(usePathname).mockReturnValue(...)`.
export const usePathname = vi.fn<() => string | null>(() => "/");
