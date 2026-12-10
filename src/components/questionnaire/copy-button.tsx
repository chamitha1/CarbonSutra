"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const LABELS = { copied: "Copied", failed: "Copy failed" } as const;

/** Copies `text` to the clipboard and says so, or says it could not. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy}>
      {state === "idle" ? label : LABELS[state]}
    </Button>
  );
}
