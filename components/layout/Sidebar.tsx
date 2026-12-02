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
import { useUser } from "../providers"
import { usePathname } from "next/navigation"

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
              path: "/",
              icon: HomeIcon,
            },
            {
              title: "Your Pantry",
              path: "/pantry",
              icon: Apple,
            },
            {
              title: "Recipes",
              path: "/recipes",
              icon: NotebookPen,
            },
            {
              title: "Favorites",
              path: "/favorites",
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
        path: "/profile",
        icon: User
      }
    ]
  }
]

/** Home is only active on "/" exactly; other tabs are active for their path and anything below it */
function isTabActive(tabPath: string, currentPath: string): boolean {
  if (tabPath === "/") return currentPath === "/";
  return currentPath === tabPath || currentPath.startsWith(`${tabPath}/`);
}

export function AppSidebar() {
  const path = usePathname();
  const { user } = useUser();
  // The Account group (Profile) only makes sense with an account, so it's shown once someone logs in
  const tabs = user ? [...data, ...userTabs] : data;

  return (
    <Sidebar side="left" variant="sidebar" collapsible="icon">
      <SidebarHeader className="items-center">
        {/* Full logo when the sidebar is open, just the hat symbol when collapsed */}
        <img src="/chef-choice-logo.png" alt="Chef Choice" className="h-28 w-auto group-data-[collapsible=icon]:hidden" />
        <img src="/chef-choice-icon.png" alt="Chef Choice" className="hidden h-8 w-auto group-data-[collapsible=icon]:block" />
      </SidebarHeader>
      <SidebarContent>
        {/* We create a SidebarGroup for each parent. */}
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