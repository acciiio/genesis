import { ModalButton, ModalLayout, openModal } from "@acciiio/ui/modal";
import { toast } from "@acciiio/ui/toast";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createContext, useContext } from "react";
import { expect, it } from "vitest";

import { Providers } from "@/app/entrypoint/providers";

it("Accio! renders the app inside the providers", () => {
  render(
    <Providers>
      <p>App content</p>
    </Providers>,
  );
  expect(screen.getByText("App content")).toBeTruthy();
});

it("Accio! shows toast.add() calls in the app toaster at the top center", async () => {
  render(
    <Providers>
      <p>App content</p>
    </Providers>,
  );
  act(() => {
    toast.add({ type: "success", title: "Saved", description: "Order ORD-1" });
  });
  const saved = await screen.findByText("Saved");
  expect(screen.getByText("Order ORD-1")).toBeTruthy();
  const toaster = saved.closest('[data-slot="toast-viewport"]');
  expect(toaster?.getAttribute("data-position")).toBe("top-center");
  act(() => {
    toast.close();
  });
  await waitFor(() => expect(screen.queryByText("Saved")).toBeNull());
});

it("Accio! updates one pending notification and leaves other messages open", async () => {
  render(
    <Providers>
      <p>App content</p>
    </Providers>,
  );
  let id!: string;
  act(() => {
    toast.add({ title: "Offline", timeout: 0 });
    id = toast.add({ type: "loading", title: "Saving" });
  });
  await screen.findByText("Saving");
  // A limited toast stays in the DOM but cannot be reached in the stack.
  expect(screen.getByText("Offline").closest("[data-limited]")).toBeNull();
  act(() => {
    toast.update(id, { type: "error", title: "Save failed" });
  });
  await screen.findByText("Save failed");
  expect(screen.queryByText("Saving")).toBeNull();
  act(() => {
    toast.close(id);
  });
  await waitFor(() => expect(screen.queryByText("Save failed")).toBeNull());
  expect(screen.getByText("Offline")).toBeTruthy();
  act(() => {
    toast.close();
  });
  await waitFor(() => expect(screen.queryByText("Offline")).toBeNull());
});

const SessionContext = createContext("none");
const SessionName = () => <p>Signed in as {useContext(SessionContext)}</p>;

it("Accio! renders openModal() content inside the app tree and returns its value", async () => {
  const user = userEvent.setup();
  // Context provided above the providers, as the root layout could add later (auth, data cache).
  render(
    <SessionContext.Provider value="Hana">
      <Providers>
        <p>App content</p>
      </Providers>
    </SessionContext.Provider>,
  );
  let result!: Promise<boolean | undefined>;
  act(() => {
    result = openModal<boolean>(() => (
      <ModalLayout
        title="Delete this order?"
        footer={
          <>
            <ModalButton variant="outline" data-autofocus>
              Cancel
            </ModalButton>
            <ModalButton variant="destructive" value>
              Delete
            </ModalButton>
          </>
        }
      >
        <SessionName />
      </ModalLayout>
    ));
  });
  const dialog = await screen.findByRole("dialog", { name: "Delete this order?" });
  expect(dialog.textContent).toContain("Signed in as Hana");
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Cancel"));
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await expect(result).resolves.toBe(true);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("Accio! resolves undefined when a modal is dismissed", async () => {
  const user = userEvent.setup();
  render(
    <Providers>
      <p>App content</p>
    </Providers>,
  );
  let result!: Promise<string | undefined>;
  act(() => {
    result = openModal<string>(() => <ModalLayout title="Details">Body</ModalLayout>);
  });
  await screen.findByRole("dialog", { name: "Details" });
  await user.keyboard("{Escape}");
  await expect(result).resolves.toBeUndefined();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
