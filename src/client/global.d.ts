// Ambient module declarations for the client bundle (built by the ServiceNow SDK, not Vite).
//
// We declare each hook + helper as a named export so that
// `import React, { useState } from "react"` works the same way it would with
// real React types installed. Everything is `any` because we're not doing
// strict React type checking in this mockup.

declare module "react" {
  const React: any;
  export default React;

  // Hooks used in this codebase
  export const useState: any;
  export const useEffect: any;
  export const useMemo: any;
  export const useCallback: any;
  export const useRef: any;
  export const useContext: any;
  export const useReducer: any;
  export const useLayoutEffect: any;

  // Common React API surface — declared as `any` so future imports don't
  // re-trigger TS2305 errors.
  export const Fragment: any;
  export const StrictMode: any;
  export const Suspense: any;
  export const createContext: any;
  export const createElement: any;
  export const cloneElement: any;
  export const forwardRef: any;
  export const memo: any;
  export const lazy: any;
  export const Children: any;
  export const Component: any;
  export type ReactNode = any;
}

declare module "react-dom/client" {
  const ReactDOM: any;
  export default ReactDOM;
  export const createRoot: any;
  export const hydrateRoot: any;
}

// CSS imports become side-effect imports at bundle time.
declare module "*.css";

// Image imports resolve to URL strings.
declare module "*.svg" {
  const content: string;
  export default content;
}
declare module "*.png" {
  const content: string;
  export default content;
}

// HTML imports are inlined as strings at build time — used by UiPage records
// (the dashboard shell, and the static Contact Support / App Privacy Policy
// pages behind their app-menu modules).
declare module "*.html" {
  const content: string;
  export default content;
}

// ServiceNow globals injected into every UI Page by <sdk:now-ux-globals>.
declare const g_user: { userName?: string; userID?: string; getFullName?: () => string } | undefined
interface Window {
  g_ck: string
}
