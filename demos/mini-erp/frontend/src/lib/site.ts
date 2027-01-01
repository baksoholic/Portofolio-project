export type SiteMode = "portal" | "admin";

export const PORTAL_HOST = "portal-erp.educatech.my.id";
export const ADMIN_HOST = "erp.educatech.my.id";
export const PORTAL_URL = `https://${PORTAL_HOST}`;

export function getSiteMode(): SiteMode {
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host === PORTAL_HOST || host.startsWith("blanja.")) {
      return "portal";
    }
    if (host === ADMIN_HOST || host.startsWith("adminblanja.")) {
      return "admin";
    }
  }
  return import.meta.env.VITE_SITE_MODE === "portal" ? "portal" : "admin";
}

export const isPortalSite = getSiteMode() === "portal";
export const isProductionAdminHost =
  typeof window !== "undefined" && window.location.hostname.toLowerCase() === ADMIN_HOST;
