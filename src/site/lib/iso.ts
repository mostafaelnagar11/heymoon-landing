import { useEffect, useLayoutEffect } from "react";

/** useLayoutEffect in the browser, useEffect on the server (no SSR warning). */
export const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** `{...inertProp(on)}` renders `inert` when on and nothing when off. React 19 takes a boolean;
    the string "" this used to pass (a React 18 workaround) reads as false in React 19, which left
    hidden panels focusable inside aria-hidden parents (the SEO brief, speed item 8). */
export const inertProp = (on: boolean): { inert?: boolean } =>
  on ? { inert: true } : {};
