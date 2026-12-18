import {
  IconDefinition,
  faBook,
  faChartPie,
  faCoins,
  faMagnifyingGlass,
  faPiggyBank,
  faPlane,
  faTableList,
} from "@fortawesome/free-solid-svg-icons";

export interface NavItem {
  to: string;
  icon: IconDefinition;
  labelKey: string;
  search?: Record<string, unknown>;
}

/** Every destination of the app: the side rail on desktop, the bottom bar and its sheet on phones. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/metadata", icon: faBook, labelKey: "nav.metadata" },
  { to: "/summary", icon: faChartPie, labelKey: "nav.summary" },
  { to: "/expenses", icon: faCoins, labelKey: "nav.expenses" },
  { to: "/travels", icon: faPlane, labelKey: "nav.trips" },
  { to: "/investments", icon: faPiggyBank, labelKey: "nav.investments" },
  {
    to: "/analysis",
    icon: faMagnifyingGlass,
    labelKey: "nav.analysis",
    search: { query: {} },
  },
  { to: "/register", icon: faTableList, labelKey: "nav.register" },
];
