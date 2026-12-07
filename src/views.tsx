/* Which component renders each page, by slug (src/pages.ts). Shared by the pre-render and the
   browser, so both render the same thing. A page in pages.ts without a view here fails the build. */
import type { ComponentType } from "react";
import { App } from "./App";

export const views: Record<string, ComponentType> = {
  "": App, // the home page: the landing
};
