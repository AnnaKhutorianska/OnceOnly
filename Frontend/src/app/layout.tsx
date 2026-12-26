import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import "@mantine/dropzone/styles.css";
import "./globals.css";

import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core";
import type { Metadata } from "next";

import { AppLayout } from "@/components/AppLayout/AppLayout";
import { inter, jetbrainsMono } from "@/theme/fonts";

import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "OnceOnly — share a secret once",
  description: "Self-destructing, encrypted secret sharing.",
  referrer: "no-referrer",
};

const RootLayout = ({ children }: LayoutProps<"/">) => {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      {...mantineHtmlProps}
    >
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
      </head>
      <body>
        <Providers>
          <AppLayout>{children}</AppLayout>
        </Providers>
      </body>
    </html>
  );
};

export default RootLayout;
