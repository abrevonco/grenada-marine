"use client";

import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import type { ComponentPropsWithoutRef, Ref } from "react";

type Props = ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> & {
  viewportClassName?: string;
  viewportRef?: Ref<HTMLDivElement>;
  orientation?: "vertical" | "horizontal" | "both";
};

function Bar({ orientation }: { orientation: "vertical" | "horizontal" }) {
  const vertical = orientation === "vertical";
  return (
    <ScrollAreaPrimitive.Scrollbar
      orientation={orientation}
      className={`flex touch-none select-none p-0.5 transition-colors ${
        vertical ? "h-full w-2.5" : "h-2.5 flex-col"
      }`}
    >
      <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-full bg-navy/35 hover:bg-navy/55" />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

export function ScrollArea({
  children,
  className = "",
  viewportClassName = "",
  viewportRef,
  orientation = "vertical",
  ...props
}: Props) {
  return (
    <ScrollAreaPrimitive.Root type="auto" className={`relative overflow-hidden ${className}`} {...props}>
      <ScrollAreaPrimitive.Viewport ref={viewportRef} className={`size-full rounded-[inherit] ${viewportClassName}`}>
        {children}
      </ScrollAreaPrimitive.Viewport>
      {orientation !== "horizontal" && <Bar orientation="vertical" />}
      {orientation !== "vertical" && <Bar orientation="horizontal" />}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
}
