# Bachat design system

Minimal, calm, consistent. Green is the brand colour; everything else is neutral.
Sources: NN/g, Refactoring UI, Vercel Geist, Linear, GOV.UK, Atlassian, Baymard (see PR notes).

## Foundations

- **Font:** Inter for everything (`font-sans`, `font-heading`). Money uses Inter with tabular
  figures (on globally). `font-mono` now renders Inter too, so do not add it; use `font-code`
  only for real IDs / account numbers / reference codes.
- **Type scale** (sentence case everywhere, no `uppercase`, no `tracking-wider` labels):
  | Use | Classes |
  | :-- | :-- |
  | Page title | `PageHeader` (24px / 600) |
  | Section title | `SectionHeader` or `text-base font-semibold` |
  | Card title | `CardTitle` (15px / 600) |
  | Body | `text-sm` (14px) |
  | Secondary / meta | `text-[13px] text-zinc-500 dark:text-zinc-400` |
  | Caption | `text-xs text-zinc-500` (12px is the minimum: no `text-[10px]`/`text-[11px]` for content) |
  | Big amount | `text-2xl font-semibold tabular-nums` (detail pages up to `text-3xl`) |
- **Colour:** neutrals = `zinc`. Brand/action = `emerald` (buttons via `<Button>`, links
  `text-emerald-700 dark:text-emerald-400`, active states `bg-emerald-50 text-emerald-800
  dark:bg-emerald-500/10 dark:text-emerald-300`). Semantic: income/positive `emerald-600/400`,
  expense/negative/overdue `rose-600/400`, warning/due-soon `amber-600/400`, info = neutral.
  Never use colour alone for meaning: add a sign (`+`/`−`), icon or word.
  No gradients, no glass/blur, no extra accent hues (violet, sky, teal, orange...) for decoration.
  Category colours from data are fine as small dots/bars.
- **Spacing:** 4px grid. Inside cards `p-5` (`size="sm"` = `p-4`), between sections `space-y-6`
  / `gap-6`, between related items `gap-2`/`gap-3`.
- **Radius:** controls `rounded-lg` (8px), cards/popovers/dialogs `rounded-xl` (11px), chips
  `rounded-full`. Do not mix in `rounded-2xl/3xl`.
- **Separation:** 1px `border-zinc-200 dark:border-zinc-800` OR spacing. No shadows on resting
  cards (`shadow-*` only on floating layers: menus, popovers, dialogs, toasts). Never nest cards.

## Components (use these, do not hand-roll)

- `PageLayout` > `PageHeader title description actions` is the top of every page. `actions`
  holds at most ONE primary button (`<Button>` default variant) plus secondary/ghost buttons.
  Filters go in a row under the header, not in the header.
- `Button` variants: `primary` (one per view), `outline` (secondary), `ghost` (tertiary/icon),
  `destructive` (confirmations only). Sizes: `sm` (36px) in toolbars/cards, default (40px) for
  forms/page actions, `icon-sm` for icon buttons (always with `aria-label`). Labels are verbs in
  sentence case: "Add bill", "Save changes", "Sync now".
- `Card` only for self-contained objects (an account, a budget, a goal, a bill, a chart). Lists
  and tables can sit in one card; do not wrap a whole page section of cards in another card.
- `Badge` for status: `primary` (paid/active/settled), `warning` (due soon/pending),
  `destructive` (overdue/failed), `secondary` (neutral/manual). Sentence case, short.
- `EmptyState icon title description action` for no data; "No results" + "Clear filters" when
  filters hide data.
- `SectionHeader` for headings inside a page.
- Tabs (`Tabs`) for switching panels; 2-4 option filters (Expense/Income) as a segmented
  `TabsList`.
- Dialogs for short tasks and confirmations; footer buttons right-aligned, primary last.

## Patterns

- **Amounts:** `maskCurrency(value, isAmountHidden)` everywhere (respect hide-amounts).
  Right-align in tables/lists, `tabular-nums`, expense shown as `−Rs. 450` in rose, income
  `+Rs. 1,200` in emerald, transfers neutral.
- **Lists/tables:** rows 44-52px, hairline dividers (`divide-y divide-zinc-100
  dark:divide-zinc-800`), hover `hover:bg-zinc-50 dark:hover:bg-zinc-800/50`, first column is
  the human name, amount column right-aligned, status as Badge, row actions in a ⋯ menu or
  appear on hover. Table header: `text-xs font-medium text-zinc-500` (no uppercase).
- **Forms:** labels above fields (`Label`, sentence case, no colon), optional fields marked
  "(optional)", one column, money inputs right-aligned with "Rs" prefix, errors under the
  field in rose with how to fix it.
- **Loading:** skeletons shaped like the content (`animate-pulse bg-zinc-100
  dark:bg-zinc-800 rounded`), never "No data" while loading.
- **Icons:** lucide, `h-4 w-4` in buttons/rows, muted (`text-zinc-400`) unless they carry
  meaning. One icon style; no icon in coloured circles everywhere.
- **Copy:** short, plain, sentence case. "Last synced 5m ago", not "LAST SYNC TIMESTAMP".
