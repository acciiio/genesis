# Code Conventions

> Shared components, hooks and utilities come from the `@acciiio` packages on npm, built in `acciiio/core`. Their behavior (sections 7.4, 10 and 11) is documented here for the code that uses them. Every `/lab` example runs in the core Lab (8.4); this repository has no Lab.

These rules apply to all code. Every rule comes with its reason. A rule without a reason does not get followed.

- **Tool-enforced rules**: Encoded in the formatter/linter config. This document only records the rationale; you do not need to follow them by hand.
- **Documented-only rules**: Checked in code review.

---

## 1. Formatting (tool-enforced)

| Item | Rule | Reason |
| --- | --- | --- |
| Indentation | 2 spaces | The JS/TS ecosystem standard. Renders at the same width in every viewer. |
| Line width | 100 | 80 wraps too aggressively in React code, where JSX attributes and types run long. |
| Quotes | Double quotes | Consistent with JSX attribute quotes. |
| Semicolons | Always | No need to think about ASI (automatic semicolon insertion) edge cases. |
| Trailing commas | Everywhere possible | Adding an item changes only one line in the diff. |
| Import order | External packages → `@/` → relative paths, blank line between groups | Where each dependency comes from is visible at a glance. |

```ts
import { Button } from "@acciiio/ui/button";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import { UserCard } from "@/entities/user";

import { formatOrderId } from "../lib/format-order-id";
```

---

## 2. Folder Structure: Feature-Sliced Design

Follow the [official FSD specification (v2.1)](https://feature-sliced.design) as-is. If this document and the official docs disagree, the official docs win.

**Reason**: The question "where does this code go?" has an answer written in a spec and enforceable by a linter (`steiger`), so the structure holds as the project grows and people change.

### 2.1 Layers (top → bottom)

| Layer | Role | Slices |
| --- | --- | --- |
| `app` | App entry, providers, router, global styles | No (segments only) |
| `pages` | Route-level screens | Yes |
| `widgets` | Large UI blocks reused across pages | Yes |
| `features` | Reused user features (actions that bring value to the user) | Yes |
| `entities` | Business entities (user, order, etc.) | Yes |
| `shared` | Reusable code that knows nothing about the business (UI kit, API client, utilities) | No (segments only) |

- The `processes` layer is officially deprecated and is not used.
- Not every layer is required. Create a layer when it becomes necessary.

### 2.2 Import rules

- **A module may only import from layers strictly below its own.** (`features` may import only `entities` and `shared`)
- **A slice may not import another slice on the same layer.** (`features/a` → `features/b` is forbidden)
- `app` and `shared` have no slices, so segments within those layers may import each other.
- When entities must reference each other, use the **`@x` notation**: the referenced slice creates a public API dedicated to the referencing slice.

```ts
// entities/order/@x/user.ts — what order exposes specifically to the user slice
export type { Order } from "../model/order";

// entities/user/model/user.ts
import type { Order } from "@/entities/order/@x/user";
```

### 2.3 Segments

Use only the standard names: `ui`, `api`, `model`, `lib`, `config`.

| Segment | Contents |
| --- | --- |
| `ui` | Components, styles |
| `api` | Backend request functions, request/response types |
| `model` | State, schemas, business logic, domain types |
| `lib` | Helper functions used within this slice |
| `config` | Configuration values, flags |

**Reason**: Grouping by "what it is" (`components`, `hooks`, `types`, `utils`) scatters a single feature across many folders. Segments group by "what it is for".

The `app` layer uses its own segments, as listed in the official docs:

| Segment | Contents |
| --- | --- |
| `entrypoint` | App-wide providers mounted by the root `app/layout.tsx` (`app/entrypoint/providers.tsx`) |
| `routes` | Helpers for the Next.js route files in the root `app/` (none here yet; the core Lab has `app/routes/dev-only.tsx`) |
| `store` | Global store configuration |
| `styles` | Global styles |

### 2.4 Public API

- Each slice exposes only what it intends to share through an `index.ts` at its root.
- Outside code **must import only through `index.ts`**. Never import a slice's internal files directly.
- In `shared`, each module is imported by its own path (`@/shared/lib/format-price`). A single-file module is its own public API (e.g. `shared/ui/<component>.tsx`, the layout shadcn/ui generates); a module made of several files gets a folder with an `index.ts`.

```ts
// entities/user/index.ts
export { UserCard } from "./ui/user-card";
export type { User } from "./model/user";

// Consumer
import { UserCard } from "@/entities/user";              // OK
import { UserCard } from "@/entities/user/ui/user-card"; // Not allowed
```

### 2.5 Pages first

Code starts out inside the `pages/<slice>` that uses it. Move it to a lower layer (`widgets`, `features`, `entities`) **once it is reused in two or more places**.

**Reason**: Splitting into layers up front creates classification overhead ("is this an entity or a feature?") and leaves behind abstractions that never actually get reused. (Officially recommended in FSD v2.1)

### 2.6 Import paths

Use package subpaths for cross-project code (`@acciiio/ui/button`, `@acciiio/hooks/use-mobile`, `@acciiio/utils/date`). Add a direct dependency for each package imported by the app. Keep project-specific modules in `src/shared`. Shared component changes belong in `core/packages/ui/src`. Within each package use relative ESM imports with a `.js` extension. This keeps the packages independent of the app’s `@/` alias.

| Target | Path |
| --- | --- |
| Within the same slice | Relative path (`./`, `../`) |
| Another slice or another layer | `@/` alias (`@/` → `src/`) |
| Between modules inside `shared` | `@/shared/...` (e.g. `@/shared/lib/format-price` from `shared/ui/price-input.tsx`) |

`shared` has no slices, so the first row does not apply to it. `@/shared/...` is what the shadcn CLI generates, so added components need no path changes.

The exception is the files of one multi-file module in `shared` (a folder with an `index.ts`): they import each other by relative path, like the files of a slice. Importing their own module through `@/shared/...` would go through its `index.ts` and create circular imports.

### 2.7 Next.js route files: the root `app/` folder

Next.js reads its routes from a folder that must be named `app`, which is also the name of the FSD `app` layer. Following the [official FSD guide for Next.js](https://feature-sliced.design/docs/guides/tech/with-nextjs), the two are kept apart:

```
app/                 # Next.js routes only (outside src)
├─ layout.tsx        # <html>, <body>, providers, metadata
├─ not-found.tsx     # export { NotFoundPage as default } from "@/pages/not-found";
└─ (app)/
   ├─ layout.tsx     # export { AppLayout as default } from "@/widgets/app-layout";
   └─ page.tsx       # export { HomePage as default } from "@/pages/home";
pages/README.md      # empty on purpose: keeps Next.js from reading src/pages as its Pages Router
src/                 # FSD layers, unchanged (src/app is the FSD app layer, imported as @/app/...)
```

- Root `app/` files hold no screens or logic: a route file re-exports a page (or widget) through its public API, and adds only what Next.js reads from that file (`metadata`, or a wrapper such as the core Lab's `devOnly`).
- Do not delete the root `pages/` folder.
- steiger scans `src` only, so a slice used only by root `app/` files (e.g. `widgets/app-layout`, mounted by `app/(app)/layout.tsx`) looks unused; turn off `fsd/insignificant-slice` for that slice in `steiger.config.ts`, with a comment.

**Reason**: Screens stay in FSD layers where steiger checks them, and the Next.js folder only maps URLs to them. The empty `pages/` folder and the separate root `app/` are the fixes the FSD guide gives for the folder name clashes.

---

## 3. Naming

### 3.1 Files and folders: kebab-case

```
entities/user/ui/user-card.tsx
entities/user/model/use-user.ts
pages/order-list/ui/order-list-page.tsx
```

**Reason**: Windows/macOS file systems are case-insensitive, so renames like `Button.tsx` → `button.tsx` get tangled in git. A single lowercase rule removes the problem entirely. The official FSD examples also use kebab-case.

### 3.2 Code identifiers

| Target | Rule | Example |
| --- | --- | --- |
| Components | PascalCase | `UserCard` |
| Custom hooks | `use` + PascalCase | `useOrders` |
| Types, interfaces | PascalCase, no `I` prefix | `User`, `OrderStatus` |
| Variables, functions | camelCase | `orderCount`, `formatDate` |
| Module-level fixed values | UPPER_SNAKE_CASE | `PAGE_SIZE` |

- Why components are PascalCase: JSX treats a tag as a component only when it starts with an uppercase letter.
- Why hooks start with `use`: React's Rules of Hooks checks identify hooks by this prefix.

### 3.3 Booleans: `is` / `has` / `can` / `should`

```ts
const isLoading = true;
const hasError = false;
const canEdit = user.role === "admin";
const shouldRetry = retryCount < 3;

<Button disabled={!canEdit} />; // Props named after HTML standards keep their names
```

**Reason**: The name alone tells you it is a boolean. (`error` is ambiguous: a boolean or an Error object?)
**Exception**: Props that share a name with an HTML standard attribute, such as `disabled`, `open`, `checked`, `required`, take no prefix.

### 3.4 Constants: UPPER_SNAKE_CASE only for module-level fixed values

```ts
const PAGE_SIZE = 20;
const API_TIMEOUT_MS = 10_000;

export const useOrders = () => {
  const pageSize = PAGE_SIZE; // A const inside a function is camelCase
};
```

**Reason**: Every function is declared with `const`, so "const means uppercase" distinguishes nothing. Only unchanging literal config values at the top of a file are uppercased so they stand out.

### 3.5 Event handlers: `on*` for props, `handle*` for implementations

```tsx
interface UserCardProps {
  user: User;
  onSelect: (id: string) => void; // on*: an event slot announced to the outside
}

export const UserCard = ({ user, onSelect }: UserCardProps) => {
  return <button onClick={() => onSelect(user.id)}>{user.name}</button>;
};

export const UserListPage = () => {
  const handleSelectUser = (id: string) => {
    // handle*: actually handles the event
  };

  return <UserCard user={user} onSelect={handleSelectUser} />;
};
```

**Reason**: This is the convention from the official React docs. `on*` means "when X happens" (what the component announces) and `handle*` means "the thing that handles X" (the actual behavior), so `onSelect={handleSelectUser}` reads as a flow on its own. Received props and internal functions never collide in name.

- Name `on*` props after their meaning in the app, not after the DOM event (`onSelect`, `onPlayMovie` rather than `onClick`).
- When passing a received prop straight through, do not wrap it: `<button onClick={onSelect}>`
- One-line handling may be inline: `onClick={() => setIsOpen(true)}`

---

## 4. Writing Code

### 4.1 Functions: always `const` arrow functions

Components, hooks, and utility functions are all defined as arrow functions.

```tsx
export const UserCard = ({ user }: UserCardProps) => {
  return <div>{user.name}</div>;
};

export const useUser = (id: string) => { ... };

export const formatDate = (date: Date) => { ... };

// For generic components in TSX, add a comma so <T> is not parsed as a tag
export const List = <T,>({ items }: ListProps<T>) => { ... };
```

**Reason**: Every function has the same shape, so there is nothing to decide, and `const` prevents redeclaration and reassignment. It is also the style the team is already used to.

- Do not use `React.FC`. Annotate the props parameter directly.

### 4.2 Exports: named exports only

```ts
export const UserCard = () => { ... };
```

**Reason**: Importers cannot rename the binding, so search and rename stay accurate. It fits the `export { X } from` re-exports of FSD public APIs (`index.ts`). Arrow functions cannot use `export default const`, so a default export would split declaration and export into two lines.

**Exception**: Files that a tool reads by their default export: config files (`next.config.ts`, `postcss.config.mjs`) and Next.js route files in the root `app/` (`page.tsx`, `layout.tsx`, `not-found.tsx`), written as a re-export where possible (`export { HomePage as default } from "@/pages/home";`, 2.7), and test stand-ins for modules with a default export (`tests/mocks/next-link.tsx`, 12.2).

### 4.3 `interface` vs `type`: use each for its own domain

| Target | Use |
| --- | --- |
| Object shapes (domain models, props) | `interface` |
| Unions, tuples, primitive aliases, utility-type compositions | `type` |

```ts
interface User {
  id: string;
  name: string;
}

type OrderStatus = "pending" | "shipped" | "delivered";
```

**Reason**: Each construct is used for what it was designed for (closer to the official TypeScript recommendation). `interface` `extends` reports conflicting properties immediately at the declaration, whereas `type` `&` silently turns conflicting properties into `never`.

### 4.4 Props types: declared separately, named `ComponentNameProps`

Declare it directly above the component. Export it only when needed elsewhere.

```tsx
interface UserCardProps {
  user: User;
  onSelect?: (id: string) => void;
}

export const UserCard = ({ user, onSelect }: UserCardProps) => { ... };

// Use type when merging with HTML attributes or when a union is needed
type ButtonProps = ComponentProps<"button"> & {
  variant: "primary" | "ghost";
};
```

**Reason**: The signature stays short, and with a single naming rule, exported props types never collide and are easy to search for.

---

## 5. Routing (Next.js App Router)

### 5.1 Routes are folders in the root `app/`

A URL is a folder in the root `app/` (2.7) with a `page.tsx` that re-exports a page slice. Screens live in `pages` and are imported through their public API.

```
app/
├─ not-found.tsx                  # 404 (no shell)
└─ (app)/                         # route group: screens inside the app shell (8.1)
   ├─ layout.tsx
   ├─ page.tsx                    # /
   └─ order/
      ├─ page.tsx                 # /order
      └─ [orderId]/page.tsx       # /order/[orderId]
```

```tsx
// app/(app)/order/page.tsx
export { OrderPage as default } from "@/pages/order";
```

- A route group (`(name)`) shares a layout without adding a URL segment; that is how a screen picks its shell (8.1).
- Next.js file names (`page.tsx`, `layout.tsx`, `not-found.tsx`) and folder names (`[orderId]`, `(app)`) are fixed by Next.js; they are the only exceptions to the kebab-case file rule.

**Reason**: Next.js routes by folder; keeping route files as one-line re-exports leaves every screen in FSD (2.7).

### 5.2 URL paths: kebab-case, singular

```
/order
/order/[orderId]
/order/new
/delivery-route
/setting/user-profile
```

**Reason**: Same casing rule as file names, so there is only one rule to remember. Paths are named after the screen's subject.

### 5.3 Path params: specific camelCase names

```
/user/[userId]/order/[orderId]
```

**Reason**: Nested routes never collide (two `[id]`s would), and destructured variables carry their meaning on their own.

How pages read params and search params (page props or `useParams`/`useSearchParams`, and Zod validation of search params) is decided with the first screen that needs them.

### 5.4 Links: `next/link` with typed routes

`typedRoutes` is on in `next.config.ts`, so `href` accepts only existing routes and a typo is a type error. Values that hold a path outside JSX (menu items) are typed `Route` from `"next"`.

```tsx
<Link href="/order" />                    // OK
<Link href={`/order/${orderId}`} />       // OK: matches /order/[orderId]
<Link href="/ordr" />                     // Type error
```

**Reason**: Checking links at compile time without writing route objects by hand.

### 5.5 Server and client components

Next.js renders components on the server unless their file starts with `"use client"`.

- A file that uses state, effects, refs, context, browser APIs, or event handlers starts with `"use client"`.
- shadcn files keep exactly the `"use client"` that `shadcn add` generates (`"rsc": true` in `components.json`); our own components follow the rule above. Either way, pages can use any `@acciiio/ui` or `shared/ui` component from a server component.
- In `pages` and `widgets`, put it on the highest file that needs it; everything that file imports runs on the client too.
- Work that needs the server (reading files, later data) stays in server components, as the core Lab's `LabCodeExample` reads example sources on the server (8.4).
- A component that reads a browser-only store with `useSyncExternalStore` passes a `getServerSnapshot` too (`ModalHost` in `@acciiio/ui/modal` renders no modals on the server).

**Reason**: Server components send less JavaScript; marking client files at the point they need it keeps that default without thinking about it on every screen.

### 5.6 Search engines: not indexed unless a page opts in

The root `app/layout.tsx` sets `robots: { index: false, follow: false }` in `metadata`. A page meant for search engines exports its own `metadata` with `robots: { index: true, follow: true }` from its route file.

**Reason**: Internal screens must never show up in search results; a public page showing up late is the smaller mistake.

---

## 6. Styling (Tailwind CSS v4)

### 6.1 Write styles as utility classes in JSX

Style components with Tailwind utility classes in `className`. The entry point loads `app/styles/index.css` once. It imports shared tokens and Tailwind sources from `@acciiio/ui/theme.css`.

- Use `@apply` only for global base styles in `app/styles`, never for component styles.

**Reason**: Styles stay inside the component, so moving or deleting a slice never leaves CSS files behind, and there are no global class name collisions. Tailwind's official docs also discourage `@apply` for component styles.

### 6.2 Class order: sorted automatically (tool-enforced)

Biome's `useTailwindSortedClasses` sorts classes in `className` and in `cn(...)` and `cva(...)` calls, and reports unsorted classes as errors. Saving in the editor or running `pnpm lint:fix` fixes them.

```tsx
<div className="text-white p-4 flex bg-primary" />   // Error
<div className="flex bg-primary p-4 text-white" />   // After auto-fix
```

**Reason**: The same set of classes always reads the same way, and diffs carry no ordering noise.
**Note**: This is a Biome nursery (experimental) rule; its name or behavior may change in a future Biome version.

### 6.3 Conditional classes: `cn()`

Combine classes with `cn()` from the [`cn`](https://github.com/shadcn-ui/cn) package, imported directly. It is a drop-in replacement for `clsx` (conditional joining) + `tailwind-merge` (conflict resolution), and it is what shadcn/ui components import. Add it with `pnpm add cn` when the first app component needs it.

```tsx
import { cn } from "cn";

<button
  className={cn(
    "rounded px-4 py-2",
    isActive && "bg-primary text-white",
    className, // An incoming "px-2" replaces "px-4"
  )}
/>
```

**Reason**: Conditions stay readable, `false`/`undefined` never leak into the class string, and a `className` passed from outside reliably overrides the defaults. It is the de facto standard (used by shadcn and most Tailwind component libraries).

### 6.4 Colors: semantic tokens only (tool-enforced)

Define shared colors in `@acciiio/ui/theme.css` under role-based names (`primary`, `background`, `foreground`, `border`, `destructive`, ...). Values are CSS variables in `:root` (and `.dark`, see 6.7), exposed to Tailwind through `@theme inline`. Components use only these token names.

```css
:root {
  --primary: oklch(0.205 0 0);
}

@theme inline {
  --color-primary: var(--primary);
}
```

```tsx
<button className="bg-primary text-white" />   // OK
<button className="bg-blue-600" />             // Lint error
<button className="bg-[#2563eb]" />            // Not allowed (not caught by lint)
<button className="hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]" /> // OK: tokens only
```

- Biome's `noTailwindRawColors` reports palette colors with a shade (`blue-600`) as errors. `white`, `black`, `transparent`, and `current` are allowed.
- Do not write literal colors as arbitrary values (`bg-[#2563eb]`) either. The lint rule does not catch these, so this part is checked in review.
- An arbitrary color value built only from tokens (`var(--...)`, e.g. with `color-mix`) is allowed, because it still follows the tokens when they change.

**Reason**: A brand color change or dark mode only touches token values instead of every component, and names say what a color is for, not what it looks like.
**Note**: `noTailwindRawColors` is a Biome nursery (experimental) rule.

### 6.5 Arbitrary values: allowed

Bracket values such as `w-[137px]` may be used when the default scale does not fit (for example, table column widths). Colors are the exception (see 6.4).

**Reason**: Business screens often need exact sizes, and forcing a token for every one-off value adds more noise than consistency.

### 6.6 Variants: `cva`

Define component variants (`variant`, `size`, ...) with `class-variance-authority` (`cva`), and derive the props from `VariantProps<typeof xxxVariants>`.

```tsx
export const buttonVariants = cva("inline-flex items-center", {
  variants: {
    variant: { default: "bg-primary text-primary-foreground", ghost: "hover:bg-muted" },
  },
  defaultVariants: { variant: "default" },
});

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;
```

`@acciiio/ui` already uses it. Add `class-variance-authority` as a direct dependency when an app component first needs variants.

**Reason**: It is what shadcn/ui components use, so our own components and generated ones share one pattern, and variant props are typed automatically.

### 6.7 Dark mode: tokens ready, toggle when needed

Dark values for every token are defined under the `.dark` class in `@acciiio/ui/theme.css`, and components use `dark:` variants. Putting the `dark` class on `<html>` switches the theme. The switching mechanism (toggle, following the OS setting) is built in the `app` layer only when it is actually needed.

**Reason**: Keeping what shadcn/ui generates means components never need dark-mode edits, while no unused toggle code is written in advance.

---

## 7. UI Components (shadcn/ui)

### 7.1 Setup

| Item | Value |
| --- | --- |
| Primitives | Base UI (`@base-ui/react`, a dependency of `@acciiio/ui`) |
| Style preset | `base-vega` (`components.json`, with `"rsc": true` for Next.js) |
| Icons | `lucide-react` |
| Font | Inter (`@fontsource-variable/inter`) |
| Location | `@acciiio/ui/<component>` (one subpath per component, 2.6); app-only components in `src/shared/ui` |

`shadcn` is a dev dependency: it provides the CLI and the shared CSS imported by `app/styles/index.css` (`shadcn/tailwind.css`: animations and Base UI state variants).

**Reason**: shadcn/ui copies component code into the repository, so we own and can change it; it is built on Tailwind and semantic tokens, matching section 6. Base UI is shadcn/ui's default primitive library.

### 7.2 Adding a component

Check the core package first. The CLI below generates app-local files. For reusable components, move the result into core and test in Lab.

1. `pnpm exec shadcn add <component>` (uses the version pinned in `package.json`).
2. Convert the generated code to these conventions:
   - Keep the `"use client"` line the CLI generates (`"rsc": true` in `components.json`, 5.5)
   - `function X()` declarations → `export const X = () => {}` (4.1)
   - A trailing `export { ... }` list → `export const` at each declaration (4.2)
   - Props types: `interface XProps` for plain object shapes, `type XProps` for intersections such as `Primitive.Props & VariantProps<...>` (4.3, 4.4)
   - Inline props types (`({ ... }: React.ComponentProps<"div">)`) → a `type XProps` declared above the component (4.4)
3. `pnpm lint:fix` to apply formatting and class sorting, then `pnpm lint`.
4. Fix what Biome still reports:
   - Arbitrary variants such as `[[data-side=left]_&]:` are a parse error in Biome's class sorter. Rewrite them as an equivalent built-in variant (`group-data-[side=left]:`).
     If no built-in variant is equivalent, move only those classes into a module-level constant passed to `cn()` (Biome checks string literals only; Tailwind still scans the file), with a comment saying why. See `INPUT_GROUP_STATE_CLASSES` in `@acciiio/ui/input-group`.
   - A lint rule that flags shadcn's own markup or behavior (e.g. `noDocumentCookie`, a11y rules) may be suppressed on that line with `// biome-ignore <rule>: generated by shadcn/ui` instead of changing the behavior.

`shadcn add` also generates the components the new one depends on (e.g. `button.tsx`). When `@acciiio/ui` already provides one, delete the generated copy and import it from `@acciiio/ui`. When the CLI asks to overwrite a file that is already converted, answer **no**.

Changes to a generated file:

- Mark what we add or change inside a shadcn file with a `// Ours:` comment (e.g. the indeterminate icon in `@acciiio/ui/checkbox`), or put our additions at the end of the file (`FieldLabelSpacer`, `FieldMessage` in `@acciiio/ui/field`), so the upstream part stays easy to compare.
- When our own component needs the name shadcn gives the root (our `Select`, `RadioGroup` taking `options`), rename shadcn's root export to `<Name>Root` (`SelectRoot`, `RadioGroupRoot`) with a comment, and put our component at the end of the same file. The other shadcn parts keep their names.

Unused parts of a generated file (e.g. `CardFooter`, `SheetTrigger`) stay: they are ready when a screen needs them and keep the file comparable to upstream. Our own exports are different: when nothing outside the file uses one, make it internal or remove it.

**Reason**: Generated code follows shadcn's style (function declarations, no semicolons). Converting once at the point of adding keeps a single style across the codebase. Formatting and class order are fixed by tools; only the function and export shape need a manual change. Suppressing instead of rewriting keeps generated components close to upstream, so later updates stay easy to compare.

### 7.3 Use shadcn components first

When a screen needs a UI element, check for a shadcn/ui component (or block) first and add it, instead of writing the markup by hand. Write our own component only when shadcn has nothing that fits.

**Reason**: shadcn components already handle accessibility, keyboard support, responsive behavior, and dark mode on our tokens. Hand-written equivalents would repeat that work with less quality.

### 7.4 Buttons

Use the shared `Button` from `@acciiio/ui/button`.

| Prop | Use |
| --- | --- |
| `variant` | By role: `default` (main action), `secondary`, `outline` (cancel, secondary actions), `ghost` (low emphasis, toolbars), `destructive` (delete and other irreversible actions), `link` |
| `size` | `xs`, `sm`, `default`, `lg`; icon-only buttons use `icon-xs`, `icon-sm`, `icon`, `icon-lg` |
| `className` | Everything else: shape (`rounded-full`), width (`w-full`), height, colors (tokens only, 6.4) |

- **Icon + text**: put `data-icon="inline-start"` (or `"inline-end"`) on the icon; the button trims the padding on that side.
- **Icon only**: an `icon*` size and `aria-label`; add a `Tooltip` when the icon alone is not obvious.
- Use `loading` to disable the action, set `aria-busy` and show a spinner. Set `loadingText` when a different label helps explain the wait.
- For navigation, use `<Link href="/" className={buttonVariants()}>Home</Link>` with `buttonVariants` from `@acciiio/ui/button`. This preserves the link role. See the [404 page](../src/pages/not-found/ui/not-found-page.tsx).
- **Joined buttons** (segmented choice, paging, split button): shadcn `ButtonGroup` (`@acciiio/ui/button-group`) with `ButtonGroupText` and `ButtonGroupSeparator`; mark the current choice with `aria-pressed`.

Every case with its code is on `/lab/button`.

**Reason**: Variants by role keep actions consistent across screens; `className` covers the rest without wrapper components, the same rule as modal layouts (11.2).

---

## 8. App Layout

### 8.1 The shell is a widget mounted by a route group layout

The app shell (sidebar, header, content area) lives in `widgets/app-layout`. The route group layout `app/(app)/layout.tsx` mounts it, and every screen that uses the shell is a route inside `(app)`.

```tsx
// app/(app)/layout.tsx
export { AppLayout as default } from "@/widgets/app-layout";
```

- Screens without the shell (sign-in, 404) are routes outside `(app)`.
- The shell is built from shadcn `sidebar` (`SidebarProvider`, `Sidebar`, `SidebarInset`, `SidebarTrigger`) and `breadcrumb`.
- `TooltipProvider` wraps the whole app in `app/entrypoint/providers.tsx`, because tooltips (including the collapsed sidebar's) need it anywhere in the tree.

**Reason**: The shell knows app-specific things (menu items, route paths), so per FSD it belongs in `widgets`, not `shared`. A route group adds no URL segment, so choosing a shell per screen is just choosing a folder.

### 8.2 Menu items: `widgets/app-layout/config/nav-items.ts`

Sidebar menu items are a `NAV_ITEMS` array of `{ title, to, icon, items? }`. `to` is typed as `Route` (5.4), so only existing route paths are accepted. `items` (`{ title, to, group? }[]`) renders a sub-menu with `SidebarMenuSub`; it is hidden while the sidebar is collapsed to icons.

### 8.3 Header titles: from the menu items

The header breadcrumb is built from `NAV_ITEMS`: for `/order/new` it shows the entries whose `to` is `/order` and `/order/new` (`Orders › New order`), for `/` the `Home` entry. Every crumb except the last is a link.

- A screen that should show a title is a menu entry (or a sub-item). How screens that are not in the menu (detail pages such as `/order/[orderId]`) get a title is decided when the first one is built.

**Reason**: Next.js routes carry no title data, so the titles come from the one list the sidebar already uses instead of a second list that could drift.

### 8.4 Lab: `/lab`, one page slice

Use the [Core Lab index](https://github.com/acciiio/core#explore-the-lab) to find the module for a screen. The paths in this section belong to Core.

This section and all `/lab` examples refer to `acciiio/core/apps/lab`; paths below are relative to it. Run `pnpm dev` from the core root. This repository has no Lab routes, no `pages/lab` and no `devOnly`.

Components are tried out in the Lab (`/lab`, one sub-page per component: `/lab/input`, `/lab/select`, ...). All Lab screens live in one page slice, `pages/lab`, one `ui/lab-<component>-page.tsx` per screen, exported from `pages/lab/index.ts`. The index page lists the sub-pages from `shared/config/index.ts`.

| File | Contents |
| --- | --- |
| `ui/lab-<component>-page.tsx` | The screen: `LabPageLayout` + one `LabSection` per topic |
| `ui/lab-<component>-<section>.tsx` | One section (`states`, `value-modes`, `form`, ...) |
| `model/lab-<component>-form-schema.ts` | The Zod schema of the section's form |
| `config/lab-<component>-options.ts` | Sample options |
| `lib/lab-<component>-<name>.ts` | Helpers for the screen (e.g. `lab-toast-code.ts` prints the playground's code) |

Sections usually follow the same order: states → layouts or adornments → value modes (uncontrolled / controlled) → React Hook Form + Zod.

Give each `LabSection` a unique, stable `id`. `LabPageLayout` derives the sticky links from its direct sections so navigating between examples preserves their values. Use the `examples` container for grids when the sidebar can squeeze controls. On the Button page, expand the code below the example to inspect or copy it.

To show an example together with its code, put the example in its own file and pass its file name to `LabCodeExample` (`<LabCodeExample file="lab-button-sizes.tsx">`). `LabCodeExample` is a server component that reads that file, so the code shown is the code that runs and cannot drift; `/lab/button` does this. The page using it stays a server component; examples that need the client have `"use client"` themselves (5.5).

Add a new screen to the routes (`app/(app)/lab/<component>/page.tsx`), the appropriate group in `LAB_GROUPS` (`shared/config/index.ts`) and the previews in `pages/lab/ui/lab-previews.tsx`. The index and sidebar use the same groups and order. Each preview is static so the whole card remains one link.

```tsx
// app/(app)/lab/input/page.tsx
import { devOnly } from "@/app/routes/dev-only";
import { LabInputPage } from "@/pages/lab";

export default devOnly(LabInputPage);
```

The Lab is a development tool: every Lab route file wraps its page in `devOnly` (`app/routes/dev-only.tsx`), which answers 404 in production builds before the page renders, and the Lab menu item exists only when `process.env.NODE_ENV === "development"`. Do not move the check into a Lab `layout.tsx`: Next.js renders a layout and its page at the same time, so the page's content (including example source code) would still end up in the production 404 HTML.

**Reason**: FSD allows grouping closely related pages in one slice; Lab screens share a purpose and will never be reused elsewhere, so separate slices would only add folders. Test screens should not appear in the menu real users see.

---

## 9. Forms (React Hook Form + Zod)

### 9.1 Setup

| Role | Library |
| --- | --- |
| Form state, submit | `react-hook-form` |
| Validation schema | `zod` (v4) |
| Connecting the two | `zodResolver` from `@hookform/resolvers/zod` |
| Layout, label, error display | shadcn `field` (`Field`, `FieldLabel`, `FieldDescription`, `FieldError`, ...) |

The first three are not installed until the first form: `pnpm add react-hook-form zod @hookform/resolvers`. `field` comes from `@acciiio/ui/field`.

**Reason**: React Hook Form is the most widely used React form library, with the most material, and the team has used it before. Zod is the de facto schema standard and will also validate URL search params (5.3), so one schema language covers every input boundary. shadcn's `field` documents React Hook Form as a first-class integration.

### 9.2 Schemas live in `model`, the type is inferred

Put the schema in the slice's `model` segment, named `<name>Schema`, in a file named `<name>-schema.ts`. Derive types from the schema instead of writing them by hand.

```ts
// pages/order-new/model/order-form-schema.ts
import { z } from "zod";

export const orderFormSchema = z.object({
  customerName: z.string().min(1, "Enter the customer name."),
  quantity: z.coerce.number<string>().int().min(1, "Must be at least 1."),
});

export type OrderFormValues = z.output<typeof orderFormSchema>;
```

- Validation messages are written in the schema, in the language users see.
- Use `z.output` (what `handleSubmit` receives) and `z.input` (what the fields hold) when they differ, e.g. with `z.coerce`.

**Reason**: Schemas are business rules (FSD `model`), not UI. One source for rules and types means they can never drift apart.

### 9.3 `useForm`: resolver + full `defaultValues`, no generics

```tsx
const form = useForm({
  resolver: zodResolver(orderFormSchema),
  defaultValues: { customerName: "", quantity: "1" },
});
```

- Always pass `defaultValues` for **every** field.
- Do not pass type arguments to `useForm`; input and output types are inferred from the resolver.

**Reason**: Without default values, inputs start uncontrolled (`undefined`) and later become controlled, React warns, and `reset()` has nothing to go back to. Inference keeps the schema the only place types are declared.

### 9.4 Every input goes through `Controller` + `Field`

Connect every input, native or not, with `Controller`, and lay it out with `Field`:

```tsx
<Controller
  name="customerName"
  control={form.control}
  render={({ field, fieldState }) => (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor={field.name}>Customer name</FieldLabel>
      <Input {...field} id={field.name} aria-invalid={fieldState.invalid} />
      <FieldError errors={[fieldState.error]} />
    </Field>
  )}
/>
```

- `data-invalid` on `Field` and `aria-invalid` on the input turn on the error styles.
- Do not use `register` for some inputs and `Controller` for others.
- Groups of choices (`CheckboxGroup`, `RadioGroup`) use `FieldSet` + `FieldLegend variant="label"` instead of `Field` + `FieldLabel`, with `data-invalid` on the `FieldSet` (10.10, 10.11).
- `Checkbox` and `Switch` take `checked` / `onCheckedChange` instead of `{...field}` (10.10, 10.12).

**Reason**: Base UI based components (Select, Checkbox, Combobox, ...) need `Controller` anyway, so using it everywhere gives one pattern for all inputs. It is the pattern shadcn's own React Hook Form guide uses.

### 9.5 Submit handler: `handle*`, receives parsed values

```tsx
const handleSave = (values: OrderFormValues) => { ... };

<form onSubmit={form.handleSubmit(handleSave)}>
```

Name the handler after what it does (`handleSave`, `handleSearch`), following 3.5. It only runs with values that passed the schema.

---

## 10. Input Components

### 10.1 One component for every usage mode

Match the height of `Input` and `Select` with `controlSize="sm"` for dense filters or `controlSize="lg"` for larger controls. Both support the default size.

An input component is written once and must work in all three modes. Do not create separate "form" and "non-form" versions.

| Mode | Usage |
| --- | --- |
| Uncontrolled | `defaultValue`, read with `ref` |
| Controlled (outside a form) | `value` + `onChange` with `useState` |
| React Hook Form | `{...field}` inside `Controller` (9.4) |

So an input component keeps the native input's props (`value`, `defaultValue`, `onChange`, `ref`, `disabled`, `readOnly`, `aria-*`) and passes them through to the element. `Field` is layout only and is used the same way outside forms.

- Inputs whose element is not a text box (`Select`, `Autocomplete`, `CheckboxGroup`, `RadioGroup`, `NumberInput`) are read uncontrolled through `name` and `FormData`; `onChange` receives the value itself (`string`, `string[]`, `number | null`), not an event. `DateInput`, `DateRangeInput`, `TimeInput`, and `TimeRangeInput` are text boxes but work the same way: their value is not always the typed text (10.13, 10.14).
- `Checkbox` and `Switch` keep shadcn's `checked` / `defaultChecked` / `onCheckedChange` (10.10, 10.12).
- An input that keeps its own value when uncontrolled (so its clear button, calendar, or chips can change it) uses `useControllableValue(value, defaultValue, onChange)` from `@acciiio/hooks/use-controllable-value` instead of repeating the controlled/uncontrolled branches.

**Reason**: Search boxes and list filters live outside forms, edit screens live inside them. One component means one set of styles and behavior, and RHF's `field.ref` reaches the element, so focusing the first error on submit works.

### 10.2 Adornments: `InputGroup`, composed where used

Prefix/suffix text, icons, and buttons are built with `InputGroup` + `InputGroupAddon` + `InputGroupInput` (not `Input`) at the usage site. A clear button or a character count is composed from the value the caller already has (`value`/`field.value`, `setValue("")`/`field.onChange("")`).

- Prebuilt combinations: `PasswordInput` (`@acciiio/ui/password-input`), because its show/hide state is the same everywhere and does not depend on the value; `NumberInput`'s `prefix` / `suffix`, because it already uses `InputGroup` for its stepper (10.8); `DateInput` / `DateRangeInput` and `TimeInput` / `TimeRangeInput`, whose calendar and time list buttons are the same everywhere (10.13, 10.14).
- Extract another prebuilt input only when the same composition repeats.

**Reason**: Most adornments differ per screen; prebuilt variants for each would multiply props. Composition keeps `Input` simple.

### 10.3 Required fields

Mark a required field with `FieldLabel required` (draws `*`, hidden from screen readers) and `aria-required` on the input. Forms set `noValidate`, so Zod is the only validation and the browser's own popups never appear.

### 10.4 Enter key: `isEnterKey`

When handling Enter in `onKeyDown`, use `isEnterKey(event)` from `@acciiio/utils/keyboard` instead of `event.key === "Enter"`.

**Reason**: While Korean is being composed (IME), the Enter that confirms a syllable also fires `keydown`. Acting on it runs the action too early and the syllable is typed again. `isEnterKey` ignores that Enter (`isComposing`, and keyCode 229 for Safari). Native form submission with Enter is not affected.

### 10.5 Field layout: space only when needed, reserve on purpose

`Field` stacks label, input, and message vertically, and by default **only what is rendered takes space**: no label, no label row; `FieldError` with no error renders nothing.

- **No visible label**: keep a name for screen readers, with `<FieldLabel className="sr-only">` or `aria-label` on the input.
- **Label row for alignment** (e.g. a button next to labeled inputs): put `<FieldLabelSpacer />` above it. If nothing can appear under the inputs in that row, `items-end` on the row container is enough instead.
- **Message row that must not move** (fields in a grid where an error would push later rows down): use `<FieldMessage errors={[fieldState.error]} description="..." />` instead of `FieldDescription` + `FieldError`. It always keeps one line and shows the error, else the description, else nothing.

`FieldLabelSpacer` and `FieldMessage` are our additions at the end of `@acciiio/ui/field`.

**Reason**: Collapsing is the compact default that fits most forms. Reserving space makes forms taller, so it is opted into only where alignment matters, and the choice is visible in the code. Compare both on `/lab/input` (Layout section).

### 10.6 Picking from a list with search: `Autocomplete`

`Autocomplete` (`@acciiio/ui/autocomplete`, built on shadcn `combobox` = Base UI `Combobox`) picks one value from a list. The trigger shows only the selected label; typing and filtering happen in a search box at the top of the opened list.

Flat lists of 200 or more options use TanStack Virtual so opening a list only mounts nearby rows. Grouped lists keep their headings and separators together with their options. Use unique, stable option values. Keep option arrays and render callbacks stable when possible, and replace arrays when data changes. A custom `renderOption` should be pure because scrolling may unmount and remount the row.

```tsx
const CITY_OPTIONS: AutocompleteOption[] = [
  { value: "seoul", label: "Seoul" },
  { value: "jeju", label: "Jeju", disabled: true },
];

<Autocomplete id="city" options={CITY_OPTIONS} value={city} onChange={setCity} />
```

- Options are `{ value, label, disabled? }[]`. Search matches `label`.
- The value is the selected option's `value` string; `""` means nothing is selected, the same as empty text fields (9.3).
- Usage modes (10.1): uncontrolled with `defaultValue` + `name` (the value is submitted with the form and read with `FormData`; the trigger is a button and has no value of its own), controlled with `value` + `onChange(value)`, and React Hook Form with `{...field}`. `ref` reaches the trigger button, so focusing the first error works.
- Clearing: when a value is selected, hovering or focusing the field swaps the chevron for an ✕ button that empties it without opening the list. On touch devices (`pointer: coarse`, no hover) the ✕ is always shown while there is a value. From the keyboard, Backspace/Delete on the focused trigger clears it; the ✕ is left out of the Tab order so filled fields do not cost an extra Tab stop. Not shown when disabled. Required fields show it too; the schema reports the empty value on submit.
- **Multiple selection**: `multiple` makes `value`/`defaultValue`/`onChange` `string[]` (in the order picked; enforced by the types). Selected options show as chips that wrap onto more lines. The list stays open while picking and the search box empties after each pick. Each chip's ✕ removes it; Backspace removes the last chip, Delete and the hover ✕ remove all. Uncontrolled values are submitted as one form entry per value (`FormData.getAll(name)`).
- **Custom chips**: `renderChip={(option) => <AutocompleteChip className="...">...</AutocompleteChip>}` changes what a chip shows and how it looks. Always return an `AutocompleteChip`: it draws the ✕ and wires removal, so custom chips cannot lose it.

```tsx
<Autocomplete
  multiple
  options={CARRIER_OPTIONS}
  value={carriers}
  onChange={setCarriers}
  renderChip={(option) => (
    <AutocompleteChip className="bg-primary/10 text-primary">
      <TruckIcon /> {option.value} {option.label}
    </AutocompleteChip>
  )}
/>
```

- **Custom options**: `renderOption={(option) => ...}` draws the inside of each list item (icons, shortcuts, a second line). Highlight, check mark, disabled state, and keyboard navigation stay with the component. Search still matches `label`, and the trigger shows `label`. Give options extra fields by extending the option type; `options` is generic, so `renderOption` and `renderChip` receive those fields typed:

```tsx
interface MenuOption extends AutocompleteOption {
  icon: LucideIcon;
  shortcut?: string;
}

<Autocomplete
  options={MENU_OPTIONS}
  renderOption={(option) => (
    <>
      <option.icon className="text-muted-foreground" />
      {option.label}
      {option.shortcut && <span className="ml-auto text-muted-foreground text-xs">{option.shortcut}</span>}
    </>
  )}
/>
```

- **Groups**: pass `{ label, options }[]` (`OptionGroup` from `@acciiio/utils/option-groups`) instead of a flat array to show headings with separators between groups. Searching filters inside each group and hides groups with no match, heading and separator included. `renderGroupLabel={(group) => ...}` draws the heading's content; extend `OptionGroup` to give groups extra fields (an icon, ...).
- **Trigger content**: `renderValue={(option) => ...}` draws the selected option in the trigger (single selection; multiple selection uses `renderChip`).
- **Typing**: extra fields on options and groups reach the render props typed when the data has a declared type (`MENU_GROUPS: MenuGroup[]`). A grouped list written inline without a type loses the option fields, so declare the types, as in the core Lab's `pages/lab/config/lab-custom-options.ts`.

For remote results, pass the current page in `options` and keep off-page selections in `remote.selectedOptions`. The app owns requests, cancellation and retries. See the [Core example](https://github.com/acciiio/core/blob/main/apps/lab/src/pages/lab/ui/lab-example-remote.tsx).

In multiple mode the trigger button fills the box behind the chips, because chips contain buttons and a button cannot contain a button; clicks on or between chips fall through to the trigger and open the list.

**Reason**: Business screens mostly pick from a fixed list (customers, carriers, codes). Keeping the search in the list means the trigger never holds half-typed text, so there is no "typed but not selected" state to resolve on blur, and it looks the same as a select. Base UI provides filtering, keyboard navigation, and accessibility, so `cmdk` is not needed. Compare the cases on `/lab/autocomplete`.

### 10.7 Picking from a short list: `Select`

`Select` (our component at the end of `@acciiio/ui/select`, built on shadcn `select` = Base UI `Select`) picks one value from a short, fixed list (status, type, priority) with no search box.

```tsx
<Select id="status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
```

- Same props (including `renderOption`, `renderValue`, groups, and `renderGroupLabel`), value (`""` = none), usage modes, and clear behavior as `Autocomplete` (10.6); the trigger looks the same and the list opens below it at the same offset. Moving a field from one to the other only changes the component name.
- Which one: a list someone would want to search (long, or growing from data) → `Autocomplete`; a short fixed list → `Select`.
- shadcn's root export `Select` is renamed `SelectRoot` in `select.tsx`, so our component can use the name `Select`. The other shadcn parts keep their names.

**Reason**: One shape for both list inputs means forms read the same and switching is cheap. A plain select has no search box, so it opens without the on-screen keyboard on phones and needs no typing.

### 10.8 Quantities: `NumberInput`

`NumberInput` (`@acciiio/ui/number-input`, built on Base UI `NumberField` inside shadcn `InputGroup`) is for numbers you calculate with: quantities, weights, amounts. Numbers that are codes (business numbers, phone numbers, postal codes, account numbers) stay strings in `Input`, so leading zeros survive and no separators appear.

```tsx
<NumberInput suffix="kg" />                                  // 1,250 kg
<NumberInput prefix="₩" />                                   // ₩ 35,000
<NumberInput suffix="pcs" showStepper min={0} max={10} />    // 3 pcs [− +]
<NumberInput formatted={false} suffix="yr" />                // 2026 yr
<NumberInput format={{ maximumFractionDigits: 1 }} />        // 1,234.6
```

- The value is `number | null`; `null` means empty. Usage modes (10.1): uncontrolled `defaultValue` + `name` (the form receives the plain number, no separators), controlled `value` + `onChange(number | null)`, React Hook Form `{...field}`.
- Thousands separators are on by default (`formatted={false}` turns them off). Separators appear when the field loses focus, not while typing, so the caret never jumps. `format` takes other `Intl.NumberFormat` options; the value is rounded to the shown precision, so what is shown is what is submitted.
- Units and signs go in `prefix` / `suffix` (text or icons), not composed around the input: the component already uses `InputGroup` for the stepper, so this is a prebuilt combination (10.2).
- `showStepper` adds − / + buttons; they disable at `min` / `max`. Arrow keys step by `step`, Shift + arrow by 10 steps. Letters cannot be typed.
- Schemas: an optional number is `z.number().nullable()`. A required number starts as `null` too, so pipe it into the real rule to get a message for the empty case:

```ts
quantity: z.number().nullable().pipe(z.number({ error: "Enter a quantity." }).int().min(1)),
```

**Reason**: Formatting, parsing (`1,234` pasted), precision, ranges, and keyboard stepping are hard to get right with a regular expression on a text input, and the value would stay a string. Base UI handles them and gives a number.

### 10.9 Multi-line text: `Textarea`

Use shadcn `Textarea` as is; it follows the same states, usage modes, and `Controller` + `Field` pattern as `Input`. For a count or buttons under the text, use `InputGroup` + `InputGroupTextarea` with an `InputGroupAddon align="block-end"` (10.2).

| Height | How |
| --- | --- |
| Grows with the content (default) | Nothing: `field-sizing-content` is built in |
| Grows up to a limit, then scrolls | `className="max-h-40"` |
| Fixed, never moves the layout | `className="field-sizing-fixed resize-none"` + `rows` |

**Note**: Firefox does not support `field-sizing` yet; there the textarea keeps its minimum height and scrolls.

### 10.10 Checkboxes: `Checkbox` (boolean) and `CheckboxGroup` (`string[]`)

**Single checkbox** (agree, "save as default"): shadcn `Checkbox` as is, with its label on the right in `<Field orientation="horizontal">`. Its props are `checked` / `onCheckedChange`, not `value` / `onChange`, so React Hook Form is connected by hand instead of `{...field}`:

```tsx
<Checkbox
  ref={field.ref}
  id={field.name}
  name={field.name}
  checked={field.value}
  onCheckedChange={field.onChange}
  onBlur={field.onBlur}
  aria-invalid={fieldState.invalid}
/>
```

**Several choices** (notification channels, cargo types): `CheckboxGroup` (`@acciiio/ui/checkbox-group`, on Base UI `CheckboxGroup`) takes `options` like `Select` and its value is `string[]`, so `{...field}` works and `ref` reaches the first checkbox for focus-on-error. Put it in a `FieldSet` with a `FieldLegend variant="label"`.

- `orientation="horizontal"` for short labels; `variant="card"` makes each option a bordered, fully clickable box; options may carry a `description`; `renderOption` draws the label.
- `showSelectAll` adds a parent checkbox over the enabled options. It shows − when some are checked and cycles: some → all → none → the earlier selection.
- Uncontrolled: only checked boxes are submitted. A single checkbox submits `"on"`; a group submits each value under `name` (`FormData.getAll(name)`).
- Schemas: a required agreement starts as `false`, so `z.boolean().pipe(z.literal(true, { error: "..." }))`; a required group is `z.array(z.string()).min(1, "...")`.

**Reason**: A group is a multi-choice list, so it shares the `options` shape and `{...field}` connection with `Select` and `Autocomplete`. A single checkbox stays as shadcn ships it, so it matches every shadcn example.

### 10.11 Picking one from a visible list: `RadioGroup`

`RadioGroup` (our component at the end of `@acciiio/ui/radio-group`, built on shadcn `radio-group` = Base UI `RadioGroup`) takes the same `options` and value as `Select` (`string`, `""` = none), so `{...field}` works and the two can be swapped. Its layout props match `CheckboxGroup` (`orientation`, `variant="card"`, `description`, `renderOption`). Put it in a `FieldSet` with a `FieldLegend variant="label"`. shadcn's root export `RadioGroup` is renamed `RadioGroupRoot` (as with `SelectRoot`, 10.7).

| Situation | Use |
| --- | --- |
| 2–5 options to compare at a glance | `RadioGroup` |
| Many options, or little room | `Select` |
| Needs search | `Autocomplete` |

- A radio cannot be unchecked by clicking it again, so there is no clear button. Start with the most common option selected, or start empty when the user must choose (then validate with `z.string().min(1, "...")`). For an optional choice, add an explicit "none" option.
- Keyboard: Tab enters the group once (on the selected radio); arrow keys move and select, skipping disabled options. `ref` reaches the selected (or first) radio for focus-on-error.
- Uncontrolled: the selected value is submitted under `name`.

**Reason**: It is a `Select` with every option on screen, so it shares the `Select` value and `options`, and the `CheckboxGroup` layout.

### 10.12 On/off settings: `Switch`

Use shadcn `Switch` as is (`size="sm"` for dense rows). Like a single `Checkbox` (10.10), its value is `boolean` and React Hook Form is connected with `checked` / `onCheckedChange` / `onBlur` / `ref`.

| | `Switch` | `Checkbox` |
| --- | --- | --- |
| Meaning | A setting that is on or off | A choice or an agreement |
| Takes effect | Usually right away | With the form's save |
| Examples | Auto dispatch, delay alerts, location sharing | Accept terms, cargo types, "save as default" |

- An on/off setting inside a saved form may still be a switch, but an agreement is always a checkbox: "on" does not read as "I agree".
- Layout: in settings lists, label and description on the left, switch on the right (`Field orientation="horizontal"` with `FieldContent` first). Short toggles may put the switch on the left; a card is `FieldLabel` around the `Field`, as with checkboxes.
- Uncontrolled: submits `"on"` when on, nothing when off.
- Switches that save immediately (disabled while saving, roll back on failure) are decided in the data fetching step.

### 10.13 Dates: `DateInput` and `DateRangeInput`

`DateInput` and `DateRangeInput` (`@acciiio/ui/date-input`) are text boxes with a calendar button (shadcn `calendar` = react-day-picker, in a shadcn `popover`). Dates can be typed or picked.

```tsx
<DateInput id="shipDate" value={shipDate} onChange={setShipDate} />
<DateRangeInput id="period" value={period} onChange={setPeriod} />  // { from, to }
```

**Value**: a `"YYYY-MM-DD"` string, not a `Date`. `""` means empty. A range is `{ from, to }` (`DateRangeValue`, empty = `EMPTY_DATE_RANGE`).

**Typing rule: the typed text is never erased or corrected while typing.**

| Typed text | Value | On blur |
| --- | --- | --- |
| `""` | `""` | — |
| `20261016`, `2026.10.16`, `2026/10/16`, `2026. 10. 16.`, `2026-1-5` | `"2026-10-16"` (normalized) | The text becomes the value |
| `2026--16` (month deleted), `2026-02-30`, `abc` | The text itself | Text stays as typed |

- Editing the middle (deleting `MM` or `DD`) leaves the other parts as they are; the field is invalid until a real date is written again.
- Invalid text is passed on as the value, so the schema can tell "not entered" from "entered wrong". The previous valid value is never kept behind the screen, and the field is never cleared on blur.
- Only `YYYY-MM-DD` order is accepted (no `MM/DD/YY`: the order is ambiguous and a 2-digit year needs a guessed century).
- Uncontrolled: a hidden input carries the value under `name`, so pressing Enter before blur still submits `"2026-10-16"`, not `20261016`. A range submits two entries under one `name` (`FormData.getAll(name)` = `[from, to]`).
- Range: each box follows the rules above on its own. A start after the end is not swapped or cleared; the schema reports it. In the calendar the first click picks the start and the second the end; the value changes only after both (closing in between keeps the old value). A click before the start makes it the new start.
- `id`, `ref`, `aria-*` go to the (start) text box, so labels and focus-on-error work; the end box is labelled "End date".
- The calendar's year dropdown spans 1900 to this year + 10.

Schemas use `isDateValue` from `@acciiio/utils/date`; the first failing check's message is shown:

```ts
shipDate: z.string().min(1, "Enter the ship date.").refine(isDateValue, "Not a valid date."),
dueDate: z.string().refine((value) => value === "" || isDateValue(value), "Not a valid date."),
period: z
  .object({ from: z.string(), to: z.string() })
  .refine(({ from, to }) => from !== "" && to !== "", "Enter the period.")
  .refine(({ from, to }) => isDateValue(from) && isDateValue(to), "Not a valid date.")
  .refine(({ from, to }) => from <= to, "The start date is after the end date."),
```

**Reason**: Losing typed text (clearing, or silently reverting on blur) and submitting a value the screen does not show (keeping the last valid value) are the two worst outcomes in a business form; keeping the text and marking it invalid avoids both. A plain text box with normalization on blur lets people type `20261016` quickly and edit the middle like any text, without a mask fighting the caret. A string value never shifts a day across time zones and compares in date order (`from <= to`).

### 10.14 Times: `TimeInput` and `TimeRangeInput`

`TimeInput` and `TimeRangeInput` (`@acciiio/ui/time-input`) follow the same typing rule as dates (10.13): text boxes whose typed text is never erased or corrected, with a clock button that opens an hour column and a minute column.

```tsx
<TimeInput id="departure" value={departure} onChange={setDeparture} />
<TimeRangeInput id="shift" value={shift} onChange={setShift} />  // { from, to }
<TimeInput step={30} />                                           // minute column: 00, 30
```

- **Value**: 24-hour `"HH:mm"` string, `""` = empty, no seconds. A range is `{ from, to }` (`TimeRangeValue`, empty = `EMPTY_TIME_RANGE`). Times are kept apart from dates; combining them into a date-time (and its time zone) is decided where data is sent.
- **Typing**: `14:30`, `14.30`, `1430`, `930` (09:30), `9:30`, `14` (14:00) read as times and are normalized on blur. Anything else (`24:00`, `14:`, `14:5`) stays as typed and is passed on as the value. AM/PM is not accepted.
- **Picker**: the clock button opens a popover with two columns, hours `00`–`23` and minutes every `step` minutes (default 5). Picking an hour changes only the hour and keeps the picker open; picking a minute changes only the minutes and closes it. Without a value, an hour pick gets minute `00` (hour `09` → `09:00`) and a minute pick gets the current hour, the one centered in the hour column (minute `25` at 20:10 → `20:25`). Both columns open centered on the value, or on the current time when empty, with focus on the hour; ↑↓ move within a column, Tab moves to the other column, Enter/Space picks. Minutes between steps (`14:07`) are typed; the hour still shows as selected.
- **Range**: each box has its own picker button. The order is **not** checked by the component, because an end before the start can be valid (overnight shift `22:00 ~ 06:00`); each schema decides.
- Uncontrolled, `id`/`ref`/`aria-*`, and the end box ("End time") work as in `DateRangeInput`.

```ts
const timeRangeSchema = z
  .object({ from: z.string(), to: z.string() })
  .refine(({ from, to }) => from !== "" && to !== "", "Enter the start and end times.")
  .refine(({ from, to }) => isTimeValue(from) && isTimeValue(to), "Not a valid time.");

shift: timeRangeSchema,                                           // overnight allowed
loadingWindow: timeRangeSchema.refine(({ from, to }) => from < to, "The end time must be after the start time."),
```

The text box shared by dates and times is `ParsedTextInput` (`@acciiio/ui/parsed-text-input`): it keeps the typed text, passes `parse(text) ?? text` on, normalizes on blur, and renders the hidden input for `name`.

**Reason**: Same rule as dates, so forms treat both alike. Separate hour and minute columns keep both lists short (24 and 12 items) and let either part be changed alone; typing covers the rest; a native `<input type="time">` looks and behaves differently per browser and follows the OS for AM/PM. 24-hour only, because AM/PM is slower to type and ambiguous around 12.

### 10.15 Additional Core controls

Choose a control by the value the app needs to submit. Import only the modules the screen uses.

| Need | Component and subpath | Integration |
| --- | --- | --- |
| Formatted digits | `FormattedInput` from `formatted-input` | Display separators and submit digits. |
| Tags | `TagInput` from `tag-input` | Use `formData.getAll(name)` for repeated entries. |
| Text limit | `CountedTextarea` from `textarea` | Show the count and set a limit as needed. |
| Nested choices | `TreeSelect` from `tree-select` | Give each node a unique string value and keep the array stable until the data changes. |
| Files | `FileUpload` from `file-upload` | Read local files with `formData.getAll(name)`. The app uploads them and validates them on the server. |
| Rich text | `RichTextEditor` from `rich-text-editor` | A named field submits JSON. Validate the document before storage or rendering. |

---

## 11. Feedback

### 11.1 Toasts with Base UI

Import the shared manager from `@acciiio/ui/toast`. Mount one `<Toaster position="top-center" />` in `src/app/entrypoint/providers.tsx`. Call the manager from client event handlers or client-side data code after the provider mounts.

```tsx
import { toast } from "@acciiio/ui/toast";

toast.add({ type: "success", title: "Saved", description: "Order ORD-2026-0142" });
const id = toast.add({ type: "loading", title: "Saving…" });
toast.update(id, { type: "success", title: "Saved" });
toast.close(id);
```

- The host accepts `position`, `limit`, `timeout` in milliseconds, `gap` and `expand`. It uses the app's theme tokens.
- Set `timeout: 0` for a persistent toast. Loading notifications stay open until updated or closed. Keep a close control available for persistent messages.
- Pass button children and a click handler via `actionProps`. Close a notification explicitly in the handler when appropriate. Calling `toast.close()` closes all notices in that manager.
- Use `toast.promise(request, { loading, success, error })` to update one notification through an async operation. Handle the returned promise's rejection.
- A separate `createToastManager()` and `<Toaster toastManager={manager} />` isolate previews from app notifications.

Core UI 0.3.0 ships the toast manager and host together. For an older project, follow the [migration guide](migrations/core-ui-0.3.md).

### 11.2 Modals: `openModal()` + `ModalLayout` + `ModalButton`

Every modal (alerts, questions, forms, pickers, details) is opened with one function, `openModal()` from `@acciiio/ui/modal`. There are no presets such as `confirm()`: a question is an ordinary modal with two buttons. Its content is whatever you render, usually a plain component; the value it closes with comes back from `await`. `<ModalHost />` renders the open modals; it is mounted once in `app/entrypoint/providers.tsx`, inside the app tree, so modal content can use routing and other app context.

```tsx
import { ModalButton, ModalLayout, openModal } from "@acciiio/ui/modal";

// A question
const isDeleted = await openModal<boolean>(() => (
  <ModalLayout
    title="Delete this order?"
    description="This cannot be undone."
    showCloseButton={false}
    classNames={{ footer: "*:flex-1" }}                  // layout is plain Tailwind
    footer={<>
      <ModalButton variant="outline" data-autofocus>Cancel</ModalButton>
      <ModalButton variant="destructive" value onClick={() => deleteOrder(id)}>Delete</ModalButton>
    </>}
  />
), { role: "alertdialog" });

// A form: render a component, get its result back
const result = await openModal<OrderFormResult>(() => <OrderForm order={order} />);
if (result?.type === "saved") {
  setOrders(...);                                       // change the page after it closes
}
```

**Three pieces**

| Piece | Role |
| --- | --- |
| `openModal(render, options?)` → `Promise<T \| undefined>` | Opens any content on top of open modals (they stack). `render` and `useModal<T>()` give `close(value)` and `dismiss()`. Resolves the `close` value, or `undefined` when dismissed (Esc, outside click, ✕, `DialogClose`, `dismiss()`). `{ role: "alertdialog" }` for questions (outside clicks do not close it). Callable from anywhere, like `toast.add()`. |
| `ModalLayout` | Use `fullScreen` for all screens or `fullScreen="mobile"` for phones. The usual shape: `title`, `description` (top), `children` (content), `footer` (bottom), all any JSX. Props only for what Tailwind cannot do with one class: `position` (nine places, default `center`), `showCloseButton` (✕, default `true`), `fixed` (`both` (default), `header`, `footer`, `none`: which parts stay put while the content scrolls). Everything else is Tailwind: `className` for the modal (width: `sm:max-w-lg`), `classNames` for `header`, `title`, `description`, `body`, `footer`. |
| `ModalButton` | A `Button` that closes its modal: with `value` → `close(value)`, without → dismiss. `onClick` is work to run first: meanwhile this button shows a spinner (`aria-busy`) and every button and dismissal is blocked; if it throws, the modal stays open (report the failure inside it). Any `Button` props (variant, size, className). |

**Footer layouts** (Tailwind on `classNames.footer`; the default is right-aligned in a row, stacked full-width on phones)

| Layout | Class |
| --- | --- |
| Center | `sm:justify-center` |
| Left | `sm:justify-start` |
| Equal widths, edge to edge (5:5) | `*:flex-1` |
| First button left, the rest right | `sm:*:first:mr-auto` |

**Focus**: on open, focus goes to the element marked `data-autofocus` (put it on Cancel in questions, so a stray Enter never confirms; or on the first input of a form), else to the modal itself, so long content starts at the top.

**Data in and out**

| Need | How |
| --- | --- |
| Pass data in | Props of the content component (`<OrderForm order={order} />`) |
| Get the input back | `close(values)` → `await openModal()` returns it, typed |
| Send data from the modal | The content component calls the API itself; on success `close(result)`, on failure stay open and notify (`toast.add({ type: "error", title })`). Or `ModalButton onClick` |
| Change the page after closing | Use the returned value after `await` |
| Change the page while it is open | Pass a function (`onChange={setFilter}`); it reaches the page on every call |

Content is rendered by `<ModalHost />`, outside the component that opened it, so **values** passed as props are the values at the time it opened; keep live state inside the content component, or read shared data from a store or the data-fetching cache. When a modal must stay bound to a page's live state, render `Dialog` parts in that page with an `open` state instead.

**How closing works**: the open state belongs to the modal store, not to Base UI. `ModalHost` passes it as the controlled `open` prop, so Esc, an outside click, ✕, or `DialogClose` only make Base UI *ask* to close (`onOpenChange(false)`). That request, and `dismiss()` (including a `ModalButton` without `value`), all go through one store function, `dismissModal`, which refuses while a `ModalButton` is running its `onClick` (`isPending`) and then asks the guard, if any. While pending, every `ModalButton` is also disabled through the modal context. `close(value)` skips both checks: closing with a result is never blocked.

**Guards**: `useModalDiscardGuard(isDirty)` asks "Discard unsaved changes?" (a question on top) before dismissing while `isDirty`; `close(value)` is never guarded.

To draw a modal from scratch, return `Dialog` parts instead of `ModalLayout` (`DialogContent` with `position` and `showCloseButton`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogBody`, `DialogFooter`, `DialogClose`) from `@acciiio/ui/dialog`.

**Reason**: Business screens open modals everywhere, often to collect input and act on it. One function that renders any component and returns its result keeps each call short, lets the content be a normal component (form state, API calls, routing), and works outside components. Presets such as `confirm()` were dropped: each wish to change their buttons (count, style, layout) turned into another option until they duplicated `ModalLayout`. What made them worth having (closing with a value, the pending lock, focus on Cancel) now lives in `ModalButton` and `data-autofocus`, so every modal gets it. Layout props were dropped for the same reason: a prop that only renames a Tailwind class is one more thing to learn. This follows the team's earlier `useModal().open(renderer)` design and fixes its gaps (one modal at a time, hook-only calls, content captured once, no closing animation). Try every case on `/lab/modal`.

---

## 12. Tests

### 12.1 Three kinds, by what they check

| Kind | Where | Runs in | Checks |
| --- | --- | --- | --- |
| Repository rules | `tests/*.test.ts` | Node (Vitest `node` project) | Files and config: menu entries point to pages, route files re-export public APIs (2.7), imported packages are declared (2.6), `@acciiio` packages come from npm, `.gitignore` |
| Components | `tests/*.test.tsx` | Chromium (Vitest `browser` project) | `src` code rendered with Testing Library: shell, menu, breadcrumb, providers, pages |
| End to end | `e2e/*.spec.ts` | Chromium (Playwright) against `next build` + `next start` | What only the real app shows: status codes, metadata, CSS from `@acciiio/ui`, hydration and console errors, phone layout |

| Command | Runs |
| --- | --- |
| `pnpm test` / `pnpm test:watch` | Repository rules and component tests |
| `pnpm test:coverage` | The same, with 100% coverage required for `src` |
| `pnpm test:e2e` | Production build, then the Playwright tests on port 3918 |
| `pnpm typecheck` | Generate Next.js route types, then check `app`, `src`, `scripts`, `tests`, `e2e` and config files (`tsconfig.test.json`) |

Run `next typegen` before `tsc` in the typecheck script. This creates the ignored `next-env.d.ts` on a fresh checkout so router types match a local build, including the nullable pathname in compatibility mode.

After `pnpm install`, install the browser once: `pnpm exec playwright install chromium --only-shell`.

**Reason**: Most behavior here is wiring of `@acciiio/ui` (tested in core), so component tests check the wiring with real components in a real browser, and end-to-end tests check what only a Next.js build produces. File rules that review used to catch are cheap to check in Node.

### 12.2 Next.js in component tests

`next/link` and `next/navigation` need the App Router, so the `browser` project aliases them to `tests/mocks/` (`vitest.config.ts`): `Link` becomes a plain anchor and `usePathname` a `vi.fn`. Set the path per test with `vi.mocked(usePathname).mockReturnValue("/order")`. `tests/setup.ts` cancels anchor navigation so a click never unloads the test page.

- Use an alias, not `vi.mock`, for these two: they are CommonJS, and a mocked CommonJS module reaches the code under test wrapped in an extra `default`.
- Replace app modules with `vi.mock` when a test needs other data (`tests/app-layout-menu.test.tsx` swaps `NAV_ITEMS` for a menu with sub-items).
- Component tests run at 1280 × 800. Phone tests call `page.viewport(375, 800)` from `vitest/browser` and reset it after each test.

### 12.3 Writing tests

- Name tests after the behavior, prefixed with `Accio!` like core: `it("Accio! closes the phone menu when a sub-item is chosen")`.
- Import app code through public APIs (`@/widgets/app-layout`, `@/pages/home`), as other slices do (2.4). Test behavior through the shell or page that uses it, not a slice's internal files.
- Query by role and accessible name first. Scope queries to a region when a name appears twice (the menu and the breadcrumb both show `Home`). Use `data-slot` / `data-sidebar` attributes only for parts without a role (sidebar state, rail).
- Add a test for every new route, menu entry, provider or shared rule, including its failure path. Check a new test fails when the behavior it guards is broken.
- Do not test `@acciiio/ui` components themselves here; their tests live in `acciiio/core`.

**Reason**: Role queries test what users and assistive technology see, and keep tests working when markup or classes change.

---

## 13. Security

### 13.1 Response headers: `next.config.ts`

Every response (pages, 404, static files) gets these headers from `headers()` in `next.config.ts`:

| Header | Value | Stops |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'`, scripts and styles from this site (inline allowed), images also `blob:`/`data:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests` | Scripts, frames and form targets from other sites; the app inside another site's frame (clickjacking) |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` | Plain HTTP after the first HTTPS visit |
| `X-Content-Type-Options` | `nosniff` | Files run as a type they were not served as |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Full URLs (with IDs and search terms) sent to other sites |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Those browser features, for the app and anything it embeds |

`poweredByHeader: false` removes `X-Powered-By: Next.js`.

- The policy uses `'unsafe-inline'` for scripts and styles instead of nonces. Next.js puts inline scripts in every page, and a nonce makes every page render on request, which would end static rendering (5.6). `'unsafe-eval'` is added only in development, where React needs it.
- A new outside origin (API, analytics, fonts, images) is added to the narrowest directive that needs it (`connect-src`, `img-src`, ...) in the same change, never by widening `default-src`. The end-to-end tests fail on any console error, so a blocked request shows up there.
- `headers()` works with `next start` and hosts that run Next.js. A static export (`output: "export"`) ignores it; then the host sets the same headers (deferred decision: hosting).

**Reason**: These are the defaults OWASP and the Next.js docs recommend, and they cost nothing while the app only loads its own files. Deciding them now means every later screen is built under them, instead of loosening a finished app.

### 13.2 Dependencies

- pnpm 12 does not install releases younger than one day (`minimumReleaseAge`). `@acciiio/*` is exempt, so a core release can be used right away.
- `trustPolicy: no-downgrade` refuses a version published with weaker evidence than earlier ones, e.g. by hand with a token after earlier versions came from GitHub Actions with provenance. This is what guards the exempt `@acciiio` releases. `trustPolicyIgnoreAfter: 10080` checks only versions from the last 7 days, because some old backports (`semver@6.3.1`, `chokidar@4.0.3`) were published without provenance.
- Never commit `file:`/`link:` overrides for `@acciiio` packages (README, "Unreleased core changes"). `tests/project.test.ts` fails if one is left in.
- Keep the published UI package free of local patches. Test the app provider with the same toast manager that consumers install from npm.
- Run `pnpm audit` when adding or updating a dependency.

### 13.3 Repository and CI

- `main` takes changes only through pull requests, and only organization owners can merge (rulesets **Protect main** and **Owner merges only**). The `verify` job of the **Checks** workflow is a required check, accepted only from GitHub Actions. Merged branches are deleted automatically.
- Workflows reference actions by full commit SHA with the version in a comment (`actions/checkout@<sha> # v7.0.1`). The repository setting refuses unpinned actions. Dependabot (`.github/dependabot.yml`) proposes updates weekly, a week after each release; read the action's release notes before merging one.
- Workflows start with `permissions: contents: read`; a job that needs more asks for it itself. Checkout uses `persist-credentials: false`.
- Secrets never go into the repository. `.env*` is ignored (except `.env.example`, which documents variable names without values), and GitHub secret scanning blocks pushes that contain known token formats.

**Reason**: A tag can be moved to other code; a SHA cannot. Read-only defaults and owner-only merges keep one compromised workflow, dependency or account from reaching `main` or the npm packages.


## 14. Genesis template and releases

- Keep the public display name and description in `src/shared/config/project.json`. Import them through `@/shared/config` so the layout, sidebar, home page and tests use one source. Only the setup command changes the initial package name and README. This avoids replacing unrelated text or injecting user input into source files.
- Use [GitHub releases](releases.md) for the template. Keep the app package private. Manual version selection lets maintainers group related changes. Release runs reuse the checks workflow and publish only the verified main commit in the upstream repository. Protect `v*` tags against updates and deletion so projects can refer to stable starting points.
- Check npm daily with Dependabot. Group `@acciiio/*` updates so related releases arrive together. A seven-day cooldown applies to other routine updates. Keep Next.js and React updates separate for review and group compatible development tool updates. GitHub Actions keeps its weekly schedule. All updates need review.
- Document manual upgrades in [migration guides](migrations/README.md) because new projects have independent Git histories.
