"use client"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { Apple, Heart, HomeIcon, LucideIcon, NotebookPen, User } from "lucide-react"
import Link from "next/link"
import { NavUser } from "./NavUser" 
import { useUser } from "@/components/providers"
import { usePathname } from "next/navigation"
import { PATHS } from "@/utils/constants";

interface SideBarItem {
    title: string, 
    tabs: SideBarTab[]
}

interface SideBarTab {
    title: string,
    path: string,
    icon: LucideIcon,
}

const data: SideBarItem[] = [
    {
        title: "Features",
        tabs: [
            {
              title: "Home",
              path: PATHS.HOME,
              icon: HomeIcon,
            },
            {
              title: "Your Pantry",
              path: PATHS.PANTRY,
              icon: Apple,
            },
            {
              title: "Recipes",
              path: PATHS.RECIPES,
              icon: NotebookPen,
            },
            {
              title: "Favorites",
              path: PATHS.FAVORITES,
              icon: Heart,
            },
        ],
    },
];

const userTabs: SideBarItem[] = [
  {
    title: "Account",
    tabs: [
      {
        title: "Profile",
        path: PATHS.PROFILE,
        icon: User
      }
    ]
  }
]

// Home is only active on "/" exactly; other tabs are active for their path and anything below it
function isTabActive(tabPath: string, currentPath: string): boolean {
  if (tabPath === PATHS.HOME) return currentPath === PATHS.HOME;
  return currentPath === tabPath || currentPath.startsWith(`${tabPath}/`);
}

export function AppSidebar() {
  const path = usePathname();
  const { user } = useUser();

  // Only show account group when a user is logged in
  const tabs = user ? [...data, ...userTabs] : data;

  return (
    <Sidebar side="left" variant="sidebar" collapsible="icon">
      <SidebarHeader className="items-center">
        {/* Full logo when the sidebar is open, just the hat symbol when collapsed. Utilize adjustable CSS for shifting visibility */}
        <img src="/chef-choice-logo.png" alt="Chef Choice" className="h-28 w-auto group-data-[collapsible=icon]:hidden" />
        <img src="/chef-choice-icon.png" alt="Chef Choice" className="hidden h-8 w-auto group-data-[collapsible=icon]:block" />
      </SidebarHeader>
      <SidebarContent>
        {/* Create a SidebarGroup for each parent. */}
        {tabs.map((item) => (
          <SidebarGroup key={item.title}>
            <SidebarGroupLabel>{item.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-1">
                {item.tabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                        <SidebarMenuItem key={tab.title}>
                            <SidebarMenuButton asChild isActive={isTabActive(tab.path, path)} className="cursor-pointer">
                                <Link href={tab.path}>
                                  <Icon />
                                  {tab.title}
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter> 
        <SidebarMenu>
            <SidebarMenuItem>
                <NavUser />
            </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}