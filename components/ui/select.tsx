"use client"

import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"

import { cn } from "@/lib/utils"
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react"

const KNOWN_LABELS: Record<string, string> = {
  all: "All",
  "all-categories": "All Categories",
  "all-types": "All Types",
  "all-accounts": "All Accounts",
  "all-status": "All Status",
  "this-month": "This Month",
  "last-month": "Last Month",
  "this-year": "This Year",
  year: "This Year",
  today: "Today",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
  quarterly: "Quarterly",
  "semi-annually": "Semi-Annually",
  expense: "Expenses",
  income: "Income",
  transfer: "Transfers",
  paid: "Paid",
  pending: "Pending",
  active: "Active Only",
  settled: "Settled Only",
  overdue: "Overdue Only",
  unpaid: "Unpaid",
  cancelled: "Cancelled",
  bank: "Bank Account",
  digital_wallet: "Digital Wallet",
  cash: "Cash Wallet",
  credit_card: "Credit Card",
  savings: "Savings",
  investment: "Investment",
  loan: "Loan",
  lent: "Lent Out",
  borrowed: "Borrowed",
  nepali: "BS (Bikram Sambat)",
  english: "AD (Gregorian)",
  BS: "BS - Bikram Sambat (नेपाली पात्रो)",
  AD: "AD - Gregorian (English Calendar)",
  NPR: "NPR - Nepalese Rupee (Rs.)",
  USD: "USD - US Dollar ($)",
  EUR: "EUR - Euro (€)",
  GBP: "GBP - British Pound (£)",
  INR: "INR - Indian Rupee (₹)",
  light: "Light",
  dark: "Dark",
  system: "System",
  nea: "Nepal Electricity Authority (NEA)",
  worldlink: "WorldLink Communications",
  khanepani: "Khanepani (Water)",
  custom: "Custom Bill",
};

function humanizeValue(val: any): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (KNOWN_LABELS[str]) return KNOWN_LABELS[str];
  if (KNOWN_LABELS[str.toLowerCase()]) return KNOWN_LABELS[str.toLowerCase()];
  return str
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function extractItemLabels(
  node: React.ReactNode,
  map: Map<string, React.ReactNode>
): void {
  if (!node) return;

  if (Array.isArray(node)) {
    for (const child of node) {
      extractItemLabels(child, map);
    }
    return;
  }

  if (!React.isValidElement(node)) return;

  const props = node.props as any;
  if (!props) return;

  if (props.value !== undefined && props.value !== null && props.children !== undefined) {
    const key = String(props.value);
    map.set(key, props.children);
  }

  if (props.children) {
    extractItemLabels(props.children, map);
  }
}

interface SelectContextType {
  getItemLabel: (value: any) => React.ReactNode;
  registerItem: (value: any, label: React.ReactNode) => void;
}

const SelectContext = React.createContext<SelectContextType | null>(null);

function Select<Value = any, Multiple extends boolean | undefined = false>({
  children,
  ...props
}: SelectPrimitive.Root.Props<Value, Multiple>) {
  const itemsRef = React.useRef<Map<string, React.ReactNode>>(new Map());
  const [, setTick] = React.useState(0);

  // Statically populate item labels from children on render so they're immediately available
  extractItemLabels(children, itemsRef.current);

  const registerItem = React.useCallback((value: any, label: React.ReactNode) => {
    if (value === undefined || value === null || label === undefined) return;
    const key = String(value);
    if (itemsRef.current.get(key) !== label) {
      itemsRef.current.set(key, label);
      setTick((t) => t + 1);
    }
  }, []);

  const getItemLabel = React.useCallback((value: any) => {
    if (value === undefined || value === null) return undefined;
    const strKey = String(value);
    if (itemsRef.current.has(strKey)) {
      return itemsRef.current.get(strKey);
    }
    return undefined;
  }, []);

  return (
    <SelectContext.Provider value={{ getItemLabel, registerItem }}>
      <SelectPrimitive.Root {...props}>
        {children}
      </SelectPrimitive.Root>
    </SelectContext.Provider>
  );
}

function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1.5 p-1.5", className)}
      {...props}
    />
  )
}

function SelectValue({ className, children, placeholder, ...props }: SelectPrimitive.Value.Props) {
  const context = React.useContext(SelectContext);

  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("flex flex-1 text-left items-center truncate", className)}
      placeholder={placeholder}
      {...props}
    >
      {(val: any) => {
        if (val === null || val === undefined || val === "") return null;

        if (typeof children === "function") {
          const res = children(val);
          if (res !== undefined && res !== null) return res;
        }

        if (children && typeof children !== "function") return children;

        const label = context?.getItemLabel(val);
        if (label !== undefined && label !== null) {
          return label;
        }

        const str = String(val);
        if (KNOWN_LABELS[str]) return KNOWN_LABELS[str];
        if (KNOWN_LABELS[str.toLowerCase()]) return KNOWN_LABELS[str.toLowerCase()];

        return humanizeValue(val);
      }}
    </SelectPrimitive.Value>
  );
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex h-10 w-full min-w-[110px] items-center justify-between gap-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-emerald-500/15 focus-visible:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 data-placeholder:text-zinc-400 dark:data-placeholder:text-zinc-500 data-[size=sm]:h-9 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon
        render={
          <ChevronDownIcon className="pointer-events-none h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500 shrink-0 ml-auto" />
        }
      />
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<
    SelectPrimitive.Positioner.Props,
    "align" | "alignOffset" | "side" | "sideOffset" | "alignItemWithTrigger"
  >) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        alignItemWithTrigger={alignItemWithTrigger}
        className="isolate z-50"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          data-align-trigger={alignItemWithTrigger}
          className={cn(
            "relative isolate z-50 max-h-64 min-w-[var(--anchor-width)] dark:[color-scheme:dark] overflow-x-hidden overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1 text-zinc-900 dark:text-zinc-100 shadow-lg duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className
          )}
          {...props}
        >
          <SelectScrollUpButton />
          <SelectPrimitive.List className="space-y-0.5">{children}</SelectPrimitive.List>
          <SelectScrollDownButton />
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn(
        "px-2.5 py-1.5 text-xs font-medium text-zinc-400 dark:text-zinc-500",
        className
      )}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  value,
  ...props
}: SelectPrimitive.Item.Props) {
  const context = React.useContext(SelectContext);

  if (context && value !== undefined && value !== null) {
    context.registerItem(value, children);
  }

  React.useLayoutEffect(() => {
    if (context && value !== undefined && value !== null && children !== undefined) {
      context.registerItem(value, children);
    }
  }, [context, value, children]);

  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      value={value}
      className={cn(
        "relative flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-sm outline-none select-none text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 hover:text-zinc-900 dark:hover:text-white data-selected:bg-emerald-50 dark:data-selected:bg-emerald-500/10 data-selected:text-emerald-700 dark:data-selected:text-emerald-300 data-disabled:pointer-events-none data-disabled:opacity-50 transition-colors",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap font-medium">
        {children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator>
        <CheckIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 ml-2" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn(
        "pointer-events-none -mx-1 my-1 h-px bg-zinc-200 dark:bg-zinc-800",
        className
      )}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpArrow>) {
  return (
    <SelectPrimitive.ScrollUpArrow
      data-slot="select-scroll-up-button"
      className={cn(
        "top-0 z-10 flex w-full cursor-default items-center justify-center bg-white dark:bg-zinc-900 py-1 text-zinc-400",
        className
      )}
      {...props}
    >
      <ChevronUpIcon className="h-3.5 w-3.5" />
    </SelectPrimitive.ScrollUpArrow>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownArrow>) {
  return (
    <SelectPrimitive.ScrollDownArrow
      data-slot="select-scroll-down-button"
      className={cn(
        "bottom-0 z-10 flex w-full cursor-default items-center justify-center bg-white dark:bg-zinc-900 py-1 text-zinc-400",
        className
      )}
      {...props}
    >
      <ChevronDownIcon className="h-3.5 w-3.5" />
    </SelectPrimitive.ScrollDownArrow>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
