import type { ComponentType, SVGProps } from "react";
import {
  // same name in Phosphor
  ArrowLeft as _ArrowLeft,
  ArrowRight as _ArrowRight,
  BookOpen as _BookOpen,
  Briefcase as _Briefcase,
  Calculator as _Calculator,
  Check as _Check,
  Clock as _Clock,
  Copy as _Copy,
  CreditCard as _CreditCard,
  FileText as _FileText,
  Fingerprint as _Fingerprint,
  Hourglass as _Hourglass,
  MapPin as _MapPin,
  Plug as _Plug,
  Plus as _Plus,
  Receipt as _Receipt,
  ShieldCheck as _ShieldCheck,
  SlidersHorizontal as _SlidersHorizontal,
  Square as _Square,
  UserPlus as _UserPlus,
  User as _User,
  Users as _Users,
  Wallet as _Wallet,
  Wrench as _Wrench,
  X as _X,
  // renamed Lucide -> Phosphor
  ArrowsDownUp as _ArrowUpDown,
  ChartBar as _BarChart3,
  Robot as _Bot,
  CaretDown as _ChevronDown,
  CaretLeft as _ChevronLeft,
  CaretRight as _ChevronRight,
  CaretUp as _ChevronUp,
  Code as _Code2,
  AddressBook as _Contact,
  DownloadSimple as _Download,
  Funnel as _Filter,
  Flask as _FlaskConical,
  Kanban as _FolderKanban,
  Question as _HelpCircle,
  Tray as _Inbox,
  Key as _KeyRound,
  Stack as _Layers,
  Layout as _LayoutTemplate,
  ChartLine as _LineChart,
  CircleNotch as _Loader2,
  SignOut as _LogOut,
  Envelope as _Mail,
  ArrowsMerge as _Merge,
  Microphone as _Mic,
  SidebarSimple as _PanelLeft,
  Sidebar as _PanelRight,
  PencilSimpleLine as _PenLine,
  PencilSimple as _Pencil,
  Quotes as _Quote,
  ArrowsClockwise as _RefreshCw,
  Scan as _ScanLine,
  MagnifyingGlass as _Search,
  MagnifyingGlassPlus as _ZoomIn,
  MagnifyingGlassMinus as _ZoomOut,
  PaperPlaneTilt as _Send,
  Star as _Star,
  Archive as _Archive,
  ArrowSquareOut as _ArrowSquareOut,
  CornersOut as _CornersOut,
  CornersIn as _CornersIn,
  Gear as _Settings,
  ShareNetwork as _Share2,
  Sparkle as _Sparkles,
  Note as _StickyNote,
  Trash as _Trash2,
  UploadSimple as _Upload,
  UsersThree as _Users2,
  Pulse as _Activity,
  CalendarBlank as _Calendar,
  Folder as _Folder,
  At as _At,
  Paperclip as _Paperclip,
  Sun as _Sun,
  Moon as _Moon,
  Desktop as _Desktop,
  DeviceMobile as _DeviceMobile,
  List as _List,
  Toolbox as _Toolbox,
  Truck as _Truck,
  CraneTower as _CraneTower,
  Screwdriver as _Screwdriver,
  Minus as _Minus,
  Image as _Image,
  Link as _Link,
  Circle as _Circle,
  Bell as _Bell,
  Warning as _Warning,
  Tag as _Tag,
  DotsThree as _DotsThree,
  CircleDashed as _CircleDashed,
  CircleHalf as _CircleHalf,
  CheckCircle as _CheckCircle,
  XCircle as _XCircle,
  Eraser as _Eraser,
  TextT as _TextT,
  ListChecks as _ListChecks,
  Checks as _Checks,
  ArrowCounterClockwise as _ArrowCounterClockwise,
  ChatCircleText as _ChatCircleText,
  BatteryCharging as _BatteryCharging,
  Broadcast as _Broadcast,
  Eye as _Eye,
  EyeSlash as _EyeSlash,
  House as _Home,
  ShoppingBag as _ShoppingBag,
  Package as _Package,
  Lightbulb as _Lightbulb,
  Lightning as _Lightning,
  Cube as _Cube,
  Camera as _Camera,
  Megaphone as _Megaphone,
  PlugsConnected as _PlugsConnected,
  Nut as _Nut,
  Fire as _Fire,
  Fan as _Fan,
  ChargingStation as _ChargingStation,
} from "@phosphor-icons/react/dist/ssr";

/**
 * Shared icon layer (WEB-117). Every icon is Phosphor (SSR entry — server-safe,
 * no client context) pinned to **bold** weight via this one wrapper, exported
 * under the names the app already uses. Swap the library / weight here, never per
 * file. (`weight` is overridable per call.)
 */
export type IconProps = SVGProps<SVGSVGElement> & { size?: number | string; weight?: string };
export type LucideIcon = ComponentType<IconProps>;

// Phosphor's strict IconWeight vs our loose `weight` — accept the raw icon loosely.
const reg = (C: ComponentType<Record<string, unknown>>): LucideIcon => {
  const Icon = (props: IconProps) => <C weight="bold" {...(props as Record<string, unknown>)} />;
  return Icon;
};

export const ArrowLeft = reg(_ArrowLeft);
export const ArrowRight = reg(_ArrowRight);
export const BookOpen = reg(_BookOpen);
export const Briefcase = reg(_Briefcase);
export const Calculator = reg(_Calculator);
export const Check = reg(_Check);
export const Clock = reg(_Clock);
export const Copy = reg(_Copy);
export const CreditCard = reg(_CreditCard);
export const FileText = reg(_FileText);
export const Fingerprint = reg(_Fingerprint);
export const Hourglass = reg(_Hourglass);
export const MapPin = reg(_MapPin);
export const Plug = reg(_Plug);
export const Plus = reg(_Plus);
export const Receipt = reg(_Receipt);
export const ShieldCheck = reg(_ShieldCheck);
export const SlidersHorizontal = reg(_SlidersHorizontal);
export const Square = reg(_Square);
export const UserPlus = reg(_UserPlus);
export const User = reg(_User);
export const Users = reg(_Users);
export const Wallet = reg(_Wallet);
export const Wrench = reg(_Wrench);
export const X = reg(_X);
export const ArrowUpDown = reg(_ArrowUpDown);
export const BarChart3 = reg(_BarChart3);
export const Bot = reg(_Bot);
export const ChevronDown = reg(_ChevronDown);
export const ChevronLeft = reg(_ChevronLeft);
export const ChevronRight = reg(_ChevronRight);
export const ChevronUp = reg(_ChevronUp);
export const Code2 = reg(_Code2);
export const Contact = reg(_Contact);
export const Download = reg(_Download);
export const Filter = reg(_Filter);
export const FlaskConical = reg(_FlaskConical);
export const FolderKanban = reg(_FolderKanban);
export const HelpCircle = reg(_HelpCircle);
export const Inbox = reg(_Inbox);
export const KeyRound = reg(_KeyRound);
export const Layers = reg(_Layers);
export const LayoutTemplate = reg(_LayoutTemplate);
export const LineChart = reg(_LineChart);
export const Loader2 = reg(_Loader2);
export const LogOut = reg(_LogOut);
export const Mail = reg(_Mail);
export const Merge = reg(_Merge);
export const Mic = reg(_Mic);
export const PanelLeft = reg(_PanelLeft);
export const PanelRight = reg(_PanelRight);
export const PenLine = reg(_PenLine);
export const Pencil = reg(_Pencil);
export const Quote = reg(_Quote);
export const RefreshCw = reg(_RefreshCw);
export const ScanLine = reg(_ScanLine);
export const Search = reg(_Search);
export const MagnifyingGlassPlus = reg(_ZoomIn);
export const MagnifyingGlassMinus = reg(_ZoomOut);
export const Send = reg(_Send);
export const Star = reg(_Star);
export const Archive = reg(_Archive);
export const ArrowSquareOut = reg(_ArrowSquareOut);
// WEB-325 — demo full-screen toggle (marketing/demo grafts).
export const CornersOut = reg(_CornersOut);
export const CornersIn = reg(_CornersIn);
export const Settings = reg(_Settings);
export const Share2 = reg(_Share2);
export const Sparkles = reg(_Sparkles);
export const ChatCircleText = reg(_ChatCircleText);
export const StickyNote = reg(_StickyNote);
export const Trash2 = reg(_Trash2);
export const Upload = reg(_Upload);
export const Camera = reg(_Camera);
export const Users2 = reg(_Users2);
export const Activity = reg(_Activity);
export const Calendar = reg(_Calendar);
export const Folder = reg(_Folder);
export const At = reg(_At);
export const Paperclip = reg(_Paperclip);
export const Sun = reg(_Sun);
export const Moon = reg(_Moon);
export const Desktop = reg(_Desktop);
export const DeviceMobile = reg(_DeviceMobile);
export const List = reg(_List);
export const Toolbox = reg(_Toolbox);
export const Truck = reg(_Truck);
export const CraneTower = reg(_CraneTower);
export const Screwdriver = reg(_Screwdriver);
export const Minus = reg(_Minus);
export const Image = reg(_Image);
export const Link = reg(_Link);
export const Circle = reg(_Circle);
export const Bell = reg(_Bell);
export const Warning = reg(_Warning);
export const Tag = reg(_Tag);
export const DotsThree = reg(_DotsThree);
export const CircleDashed = reg(_CircleDashed);
export const CircleHalf = reg(_CircleHalf);
export const CheckCircle = reg(_CheckCircle);
export const XCircle = reg(_XCircle);
export const Eraser = reg(_Eraser);
export const TextT = reg(_TextT);
export const ListChecks = reg(_ListChecks);
export const Checks = reg(_Checks);
export const ArrowCounterClockwise = reg(_ArrowCounterClockwise);
export const BatteryCharging = reg(_BatteryCharging);
export const Broadcast = reg(_Broadcast);
export const Eye = reg(_Eye);
export const EyeSlash = reg(_EyeSlash);
export const Home = reg(_Home);
export const ShoppingBag = reg(_ShoppingBag);
export const Package = reg(_Package);
export const Lightbulb = reg(_Lightbulb);
export const Lightning = reg(_Lightning);
export const Cube = reg(_Cube);
export const Megaphone = reg(_Megaphone);
export const PlugsConnected = reg(_PlugsConnected);
export const Nut = reg(_Nut);
export const Fire = reg(_Fire);
export const Fan = reg(_Fan);
export const ChargingStation = reg(_ChargingStation);

/**
 * Square's "Channels" mark (founder, 9 Oct 2026): three squares and a plus on a 2×2
 * grid. Phosphor has no such glyph, so it's drawn here on Phosphor's grid and stroke
 * (1.5 at regular, 2.25 at the default bold), so it sits with the others.
 */
export const GridPlus: LucideIcon = ({ size = "1em", weight, strokeWidth, ...rest }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth ?? (weight === "regular" || weight === "light" || weight === "thin" ? 1.5 : 2.25)}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...rest}
  >
    <rect x="3.75" y="3.75" width="6.5" height="6.5" rx="1.25" />
    <rect x="13.75" y="3.75" width="6.5" height="6.5" rx="1.25" />
    <rect x="3.75" y="13.75" width="6.5" height="6.5" rx="1.25" />
    <path d="M17 13.75v6.5M13.75 17h6.5" />
  </svg>
);
