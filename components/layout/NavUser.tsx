"use client"

import {
  Apple,
  BadgeCheck,
  Bell,
  ChevronsUpDown,
  CreditCard,
  LogIn,
  LogOut,
  Sparkles,
  User,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useUser } from "../providers"
import { Button } from "../ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import Link from "next/link"
import { usePathname } from "next/navigation"


export function NavUser() {
  const { isMobile, state } = useSidebar();
  const { user, logout } = useUser();
  const path = usePathname();

  // Hide login button on login/signup pages when user is not logged in
  if (!user) {
    if (path === "/login" || path === "/signup") {
      return null;
    }

    // Collapsed to icons: just the login icon, with the label as a tooltip (like the sidebar's tabs).
    // The group-data classes come from the sidebar, so the layout switches without waiting for JS.
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild className="w-full group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
            <Link href="/login" aria-label="Log In">
              <LogIn />
              <span className="group-data-[collapsible=icon]:hidden">Log In</span>
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right" hidden={state !== "collapsed" || isMobile}>Log In</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground cursor-pointer"
            >
                <UserAvatarDisplay />
                <ChevronsUpDown className="ml-auto size-4" /> 
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="flex items-center gap-2 p-2 font-normal">
              <UserAvatarDisplay />
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup> 
              <DropdownMenuItem asChild>
                <Link className="cursor-pointer" href="/profile">
                  <User />
                  Profile
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link className="cursor-pointer" href="/pantry">
                  <Apple />
                  My Pantry
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild> 
              <Button className="cursor-pointer w-full" onClick={logout}>
                <LogOut />
                Log Out
              </Button>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/**
 * The user's initial in a badge, then their username and email. Users can't upload a picture,
 * so there's no image: the old one always failed and fell back to a hard-coded "AN".
 */
export function UserAvatarDisplay() { 
  const { user } = useUser();

  return (
    <>
        <Avatar className="h-8 w-8 rounded-lg" aria-hidden>
          <AvatarFallback className="rounded-lg bg-primary font-semibold text-primary-foreground">
            {user?.username?.[0]?.toUpperCase() ?? "?"}
          </AvatarFallback>
        </Avatar>
        <div className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">{user?.username}</span>
          <span className="truncate text-xs">{user?.email}</span>
        </div>
    </>
  )
}