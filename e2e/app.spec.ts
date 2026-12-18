import { expect, type Page, test } from "@playwright/test";

import { project } from "@/shared/config";

// Fails the test on uncaught exceptions and console errors, including hydration mismatches.
const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
};

const sidebar = (page: Page) => page.locator('[data-slot="sidebar"]');
const sidebarContainer = (page: Page) => page.locator('[data-slot="sidebar-container"]');
const trigger = (page: Page) => page.locator('[data-sidebar="trigger"]');

test.describe("home", () => {
  test("Accio! serves the home page in the shell without errors", async ({ page }) => {
    const errors = watchErrors(page);
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(project.displayName);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      project.description,
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Hello, ${project.displayName}`,
    );
    await expect(
      sidebarContainer(page).getByRole("link", { name: "Home", exact: true }),
    ).toHaveAttribute("data-active", "");
    const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText("Home");
    expect(errors).toEqual([]);
  });

  test("Accio! sends the security headers and no framework banner", async ({ page }) => {
    const errors = watchErrors(page);
    const response = await page.goto("/");
    const headers = response?.headers() ?? {};
    const csp = headers["content-security-policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    // Production React needs no eval; only `next dev` allows it.
    expect(csp).not.toContain("unsafe-eval");
    expect(headers["strict-transport-security"]).toBe("max-age=63072000; includeSubDomains");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers["x-powered-by"]).toBeUndefined();
    // The policy must not block the app itself: the shell hydrates and opens the menu.
    await trigger(page).click();
    await expect(sidebar(page)).toHaveAttribute("data-state", "collapsed");
    expect(errors).toEqual([]);
  });

  test("Accio! sends the security headers on 404 responses too", async ({ page }) => {
    const response = await page.goto("/does-not-exist");
    expect(response?.status()).toBe(404);
    expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("Accio! serves one robots policy for the private or public home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /^(noindex, nofollow|index, follow)$/,
    );
  });

  test("Accio! applies the @acciiio/ui theme and the classes its components use", async ({
    page,
  }) => {
    await page.goto("/");
    const body = page.locator("body");
    await expect(body).toHaveCSS("font-family", /Inter Variable/);
    // Tailwind generated the sidebar classes from the package (16rem wide, token background).
    await expect(sidebarContainer(page)).toBeVisible();
    expect((await sidebarContainer(page).boundingBox())?.width).toBe(256);
    const inner = page.locator('[data-slot="sidebar-inner"]');
    await expect(inner).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
});

test.describe("sidebar", () => {
  test("Accio! collapses to icons and expands with the trigger and the shortcut", async ({
    page,
    context,
  }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await expect(sidebar(page)).toHaveAttribute("data-state", "expanded");

    await trigger(page).click();
    await expect(sidebar(page)).toHaveAttribute("data-state", "collapsed");
    await expect.poll(async () => (await sidebarContainer(page).boundingBox())?.width).toBe(48);
    const cookies = await context.cookies();
    expect(cookies.find((cookie) => cookie.name === "sidebar_state")?.value).toBe("false");

    // Collapsed entries show their title on hover.
    await sidebarContainer(page).getByRole("link", { name: "Home", exact: true }).hover();
    await expect(page.locator('[data-slot="tooltip-content"]')).toHaveText("Home");

    await page.keyboard.press("ControlOrMeta+b");
    await expect(sidebar(page)).toHaveAttribute("data-state", "expanded");
    await expect.poll(async () => (await sidebarContainer(page).boundingBox())?.width).toBe(256);
    expect(errors).toEqual([]);
  });

  test("Accio! opens as a sheet on phones and closes after navigating", async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(sidebarContainer(page)).toBeHidden();

    await trigger(page).click();
    const sheet = page.getByRole("dialog", { name: "Sidebar" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("link", { name: "Home", exact: true }).click();
    await expect(sheet).toBeHidden();

    await trigger(page).click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test.describe("not found", () => {
  test("Accio! answers unknown paths with a 404 page outside the shell", async ({ page }) => {
    const response = await page.goto("/does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
    await expect(sidebar(page)).toHaveCount(0);
    // Next.js adds its own `noindex` to 404 responses next to the app default.
    const robots = await page
      .locator('meta[name="robots"]')
      .evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);
  });

  test("Accio! keeps the recovery link visible on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/does-not-exist");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Page not found" })).toBeInViewport();
    const home = main.getByRole("link", { name: "Back to home" });
    await expect(home).toBeInViewport({ ratio: 1 });
    await expect(home).toHaveAttribute("href", "/");
    expect(await main.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  });

  test("Accio! links back home into the shell", async ({ page }) => {
    await page.goto("/does-not-exist");
    // Watch after loading: the browser logs the 404 response itself as a console error.
    const errors = watchErrors(page);
    await page.getByRole("link", { name: "Back to home" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Hello, ${project.displayName}`,
    );
    await expect(sidebar(page)).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("Accio! has no Lab routes; the Lab lives in acciiio/core", async ({ page }) => {
    const response = await page.goto("/lab");
    expect(response?.status()).toBe(404);
  });
});
