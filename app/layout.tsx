import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/Sidebar";
import { UserProvider, PantryProvider, FavoritesProvider } from "@/components/providers";
import { ThemeProvider } from "@/components/theme-provider";
import { Header } from "@/components/layout/Header";
import { GetUserWithToken } from "@/lib/actions";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Chef Choice",
  description: "Pick what you have, and we'll choose what's for dinner.",
};

// The layout reads the session cookie (GetUserWithToken) at the top level, which Cache Components
// can't prerender. `instant = false` lets every route block on that request instead of failing the build.
// Better long-term fix: pass a user *promise* into UserProvider inside a <Suspense> and unwrap it with use()
// (see node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md).
export const instant = false;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await GetUserWithToken();

  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", inter.variable)}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {
          /**
           * First, Tooltips to ensure everything can have a Tooltip
           * Second, Providers to ensure that context functions can be called anywhere
           * Finally, SidebarProvider as the Sidebar will be constant throughout the website
           */
          }
          <TooltipProvider>
            <UserProvider initialUser={user}>
              <PantryProvider>
                <FavoritesProvider>
                  <SidebarProvider>
                    <AppSidebar />
                    <SidebarInset>
                      <Header />
                      {children}
                    </SidebarInset>
                  </SidebarProvider>
                </FavoritesProvider>
              </PantryProvider>
            </UserProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>

  );
}
