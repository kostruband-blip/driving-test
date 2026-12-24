import "@fontsource-variable/inter";
import "./styles/tokens.css";
import "./styles/base.css";

import { type ReactNode, useEffect } from "react";
import { Links, type LinksFunction, Meta, Outlet, Scripts, ScrollRestoration, useParams } from "react-router";

import { RouteError } from "~/components/RouteError";
import { LoadingState } from "~/components/ui/States";
import { DEFAULT_LOCALE, MESSAGES, isLocale } from "~/i18n/index";
import { AppStateProvider } from "~/state/app-state";
import { registerOffline } from "~/state/offline";

export const links: LinksFunction = () => [
  { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}favicon.svg` },
  { rel: "apple-touch-icon", href: `${import.meta.env.BASE_URL}apple-touch-icon.png` },
  { rel: "manifest", href: `${import.meta.env.BASE_URL}manifest.webmanifest` },
];

export function Layout({ children }: { children: ReactNode }) {
  const { locale } = useParams();
  return (
    <html lang={isLocale(locale) ? locale : DEFAULT_LOCALE}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#2346d6" />
        <meta name="format-detection" content="telephone=no" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  useEffect(registerOffline, []);
  return (
    <AppStateProvider>
      <Outlet />
    </AppStateProvider>
  );
}

export function HydrateFallback() {
  return <LoadingState label={MESSAGES[DEFAULT_LOCALE].common.loading} />;
}

export function ErrorBoundary() {
  return (
    <main>
      <RouteError />
    </main>
  );
}
