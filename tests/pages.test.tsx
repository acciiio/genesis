import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { HomePage } from "@/pages/home";
import { NotFoundPage } from "@/pages/not-found";

it("Accio! the home page has one top-level heading", () => {
  render(<HomePage />);
  expect(
    screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent),
  ).toEqual(["Hello, genesis"]);
});

it("Accio! the 404 page says what happened and links back home", () => {
  render(<NotFoundPage />);
  expect(screen.getByRole("main")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Page not found");
  expect(screen.getByRole("link", { name: "Back to home" }).getAttribute("href")).toBe("/");
});
