"use client";

import React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/utils";

export const Drawer = DialogPrimitive.Root;
export const DrawerTrigger = DialogPrimitive.Trigger;
export const DrawerClose = DialogPrimitive.Close;

const SIDE_STYLES = {
  right: "inset-y-0 right-0 h-full w-full max-w-md border-l border-border",
  left: "inset-y-0 left-0 h-full w-full max-w-md border-r border-border",
};

/**
 * Slide-over drawer built on Radix Dialog with overlay tonal elevation.
 * @param {{ side?: "left" | "right", showClose?: boolean, className?: string, children: React.ReactNode }} props
 */
export function DrawerContent({
  side = "right",
  showClose = true,
  className,
  children,
  ...props
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
      <DialogPrimitive.Content
        className={cn(
          "fixed z-50 flex flex-col bg-[var(--overlay)] text-text-default shadow-dropdown dark:ring-1 dark:ring-white/10 focus:outline-none",
          SIDE_STYLES[side] || SIDE_STYLES.right,
          className
        )}
        {...props}
      >
        {children}
        {showClose && (
          <DialogPrimitive.Close
            className="absolute right-3.5 top-3.5 rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text-default"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DrawerHeader({ className, ...props }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 border-b border-border dark:border-white/10 px-5 py-4",
        className
      )}
      {...props}
    />
  );
}

export function DrawerTitle({ className, ...props }) {
  return (
    <DialogPrimitive.Title
      className={cn("text-base font-bold tracking-[-0.015em] text-text-default", className)}
      {...props}
    />
  );
}

export function DrawerDescription({ className, ...props }) {
  return (
    <DialogPrimitive.Description
      className={cn("text-xs text-text-muted", className)}
      {...props}
    />
  );
}

export function DrawerFooter({ className, ...props }) {
  return (
    <div
      className={cn(
        "mt-auto flex items-center justify-end gap-2 border-t border-border dark:border-white/10 px-5 py-3",
        className
      )}
      {...props}
    />
  );
}
