"use client";
import { useId } from "react";
import { Mark } from "@/lib/mark";

export function Logo({ className = "size-6" }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return <Mark className={className} border id={`gb${id}`} />;
}
