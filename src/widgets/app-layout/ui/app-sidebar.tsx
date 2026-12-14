"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@acciiio/ui/sidebar";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS } from "../config/nav-items";

export const AppSidebar = () => {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  // The mobile sidebar is a sheet over the page, so close it once a link is chosen.
  const handleNavigate = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />} onClick={handleNavigate}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
                G
              </div>
              <span className="font-semibold">genesis</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {NAV_ITEMS.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={pathname === item.to}
                  render={<Link href={item.to} />}
                  onClick={handleNavigate}
                >
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
                {item.items && (
                  <SidebarMenuSub>
                    {item.items.map((subItem) => (
                      <SidebarMenuSubItem key={subItem.title}>
                        {subItem.group && (
                          <div className="px-2 pt-3 pb-1.5 text-xs font-medium text-muted-foreground">
                            {subItem.group}
                          </div>
                        )}
                        <SidebarMenuSubButton
                          isActive={pathname === subItem.to}
                          render={<Link href={subItem.to} />}
                          onClick={handleNavigate}
                        >
                          <span>{subItem.title}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
};
