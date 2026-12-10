/**
 * Client-safe demo-mode flag. `NEXT_PUBLIC_*` values are inlined at build
 * time, so components can use this to hide demo-only affordances (one-click
 * persona sign-in) when a deployment sets `NEXT_PUBLIC_DEMO_MODE="false"`.
 */
export const DEMO_MODE_ENABLED: boolean = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
