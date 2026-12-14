import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";

import { Providers } from "@/app/entrypoint/providers";
import { project } from "@/shared/config";
import { AppLayout } from "@/widgets/app-layout";

// The shell as the root layout mounts it: providers around the `(app)` route group layout.
const renderShell = () =>
  render(
    <Providers>
      <AppLayout>
        <p>Page content</p>
      </AppLayout>
    </Providers>,
  );

const getSidebar = () => document.querySelector<HTMLElement>('[data-slot="sidebar"]');
const getBreadcrumb = () => screen.getByRole("navigation", { name: "breadcrumb" });
const getMenuLink = (name: string) => {
  const sidebar = getSidebar();
  if (!sidebar) throw Error("The sidebar is not rendered");
  return within(sidebar).getByRole("link", { name });
};
const getHeaderTrigger = () => {
  const trigger = document.querySelector<HTMLElement>('[data-sidebar="trigger"]');
  if (!trigger) throw Error("The header has no sidebar trigger");
  return trigger;
};

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/");
});

afterEach(async () => {
  await page.viewport(1280, 800);
});

it("Accio! renders the page inside the shell with the brand linking home", () => {
  renderShell();
  const main = screen.getByRole("main");
  expect(within(main).getByText("Page content")).toBeTruthy();
  expect(main.querySelector("header")).not.toBeNull();
  const brand = screen.getByRole("link", { name: `${project.displayName} start page` });
  expect(brand.getAttribute("href")).toBe("/");
  expect(getSidebar()?.dataset.state).toBe("expanded");
});

it("Accio! marks the current menu entry and shows it as the only crumb", () => {
  renderShell();
  const home = getMenuLink("Home");
  expect(home.getAttribute("href")).toBe("/");
  expect(home.hasAttribute("data-active")).toBe(true);
  const breadcrumb = getBreadcrumb();
  expect(within(breadcrumb).getByText("Home").getAttribute("aria-current")).toBe("page");
  expect(breadcrumb.querySelectorAll("a")).toHaveLength(0);
});

it("Accio! shows no crumb and no active entry on a route outside the menu", () => {
  vi.mocked(usePathname).mockReturnValue("/settings");
  renderShell();
  expect(within(getBreadcrumb()).queryAllByRole("listitem")).toEqual([]);
  expect(getMenuLink("Home").hasAttribute("data-active")).toBe(false);
});

it("Accio! treats a missing pathname as the home page in the header", () => {
  vi.mocked(usePathname).mockReturnValue(null);
  renderShell();
  expect(within(getBreadcrumb()).getByText("Home").getAttribute("aria-current")).toBe("page");
});

it("Accio! collapses to icons with the trigger and the shortcut and stores the state", async () => {
  const user = userEvent.setup();
  renderShell();
  const sidebar = getSidebar();

  await user.click(getHeaderTrigger());
  expect(sidebar?.dataset.state).toBe("collapsed");
  expect(sidebar?.dataset.collapsible).toBe("icon");
  expect(document.cookie).toContain("sidebar_state=false");

  // Collapsed entries show their title in a tooltip instead of a label.
  await user.hover(getMenuLink("Home"));
  await waitFor(() =>
    expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toBe("Home"),
  );

  act(() => {
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
  });
  expect(sidebar?.dataset.state).toBe("expanded");
  expect(document.cookie).toContain("sidebar_state=true");

  // The rail on the sidebar edge toggles it too.
  const rail = document.querySelector<HTMLElement>('[data-sidebar="rail"]');
  if (!rail) throw Error("The sidebar has no rail");
  fireEvent.click(rail);
  expect(sidebar?.dataset.state).toBe("collapsed");
});

it("Accio! opens the menu as a sheet on phones and closes it once a link is chosen", async () => {
  await page.viewport(375, 800);
  const user = userEvent.setup();
  renderShell();
  await waitFor(() => expect(getSidebar()?.dataset.state).toBeUndefined());

  await user.click(getHeaderTrigger());
  const sheet = await screen.findByRole("dialog", { name: "Sidebar" });
  expect(sheet.dataset.mobile).toBe("true");
  await user.click(within(sheet).getByRole("link", { name: "Home" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  await user.click(getHeaderTrigger());
  const brand = within(await screen.findByRole("dialog")).getByRole("link", {
    name: `${project.displayName} start page`,
  });
  await user.click(brand);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  await user.click(getHeaderTrigger());
  await screen.findByRole("dialog");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
