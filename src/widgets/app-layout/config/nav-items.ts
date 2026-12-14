import { HouseIcon, type LucideIcon } from "lucide-react";
import type { Route } from "next";

interface NavSubItem {
  group?: string;
  title: string;
  to: Route;
}

interface NavItem {
  title: string;
  to: Route;
  icon: LucideIcon;
  items?: NavSubItem[];
}

export const NAV_ITEMS: NavItem[] = [{ title: "Home", to: "/", icon: HouseIcon }];
