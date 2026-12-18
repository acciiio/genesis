import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { expect, it, onTestFinished, vi } from "vitest";
import { page } from "vitest/browser";

import { Providers } from "@/app/entrypoint/providers";
import { AppLayout } from "@/widgets/app-layout";

// A menu shaped like a real app: sub-items, a sub-item group, and a path that shares a prefix.
vi.mock("@/widgets/app-layout/config/nav-items", async () => {
  const { ChartBarIcon, HouseIcon, PackageIcon } = await import("lucide-react");
  return {
    // biome-ignore lint/style/useNamingConvention: replaces the module's NAV_ITEMS export
    NAV_ITEMS: [
      { title: "Home", to: "/", icon: HouseIcon },
      {
        title: "Orders",
        to: "/order",
        icon: PackageIcon,
        items: [
          { title: "New order", to: "/order/new", group: "Create" },
          { title: "Returns", to: "/order/return" },
        ],
      },
      { title: "Order stats", to: "/order-stats", icon: ChartBarIcon },
    ],
  };
});

const renderShellAt = (pathname: string) => {
  vi.mocked(usePathname).mockReturnValue(pathname);
  render(
    <Providers>
      <AppLayout>
        <p>Page content</p>
      </AppLayout>
    </Providers>,
  );
};

const getMenuLink = (name: string) => {
  const sidebar = document.querySelector<HTMLElement>('[data-slot="sidebar"]');
  if (!sidebar) throw Error("The sidebar is not rendered");
  return within(sidebar).getByRole("link", { name });
};

const getCrumbs = () => {
  const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
  return within(breadcrumb)
    .queryAllByRole("listitem")
    .map((item) => item.textContent);
};

it("Accio! lists parents as links and the current sub-item as the page", () => {
  renderShellAt("/order/new");
  expect(getCrumbs()).toEqual(["Orders", "New order"]);
  const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
  expect(within(breadcrumb).getByRole("link", { name: "Orders" }).getAttribute("href")).toBe(
    "/order",
  );
  expect(within(breadcrumb).getByText("New order").getAttribute("aria-current")).toBe("page");
});

it("Accio! highlights only the exact menu entry and shows sub-item group labels", () => {
  renderShellAt("/order/new");
  const isActive = (name: string) => getMenuLink(name).hasAttribute("data-active");
  expect(isActive("New order")).toBe(true);
  expect(isActive("Orders")).toBe(false);
  expect(isActive("Returns")).toBe(false);
  expect(isActive("Home")).toBe(false);
  const group = screen.getByText("Create");
  expect(group.nextElementSibling?.textContent).toBe("New order");
  expect(getMenuLink("Returns").getAttribute("href")).toBe("/order/return");
});

it("Accio! matches parents by whole path segments, not by prefix", () => {
  renderShellAt("/order-stats");
  expect(getCrumbs()).toEqual(["Order stats"]);
  expect(getMenuLink("Order stats").hasAttribute("data-active")).toBe(true);
});

it("Accio! keeps the parent navigable on an unlisted detail page", () => {
  renderShellAt("/order/123");
  expect(getCrumbs()).toEqual(["Orders"]);
  const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
  expect(within(breadcrumb).getByRole("link", { name: "Orders" }).getAttribute("href")).toBe(
    "/order",
  );
  expect(breadcrumb.querySelector("[aria-current]")).toBeNull();
  expect(getMenuLink("Orders").hasAttribute("data-active")).toBe(false);
});

it("Accio! never adds the home entry as a parent of other pages", () => {
  renderShellAt("/order");
  expect(getCrumbs()).toEqual(["Orders"]);
  expect(getMenuLink("Orders").hasAttribute("data-active")).toBe(true);
});

it("Accio! closes the phone menu when a sub-item is chosen", async () => {
  await page.viewport(375, 800);
  onTestFinished(() => page.viewport(1280, 800));
  const user = userEvent.setup();
  renderShellAt("/");
  await waitFor(() =>
    expect(document.querySelector('[data-slot="sidebar"]')?.getAttribute("data-state")).toBeFalsy(),
  );
  await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
  const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
  await user.click(within(sheet).getByRole("link", { name: "Returns" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
