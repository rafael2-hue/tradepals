import type { ComponentType, SVGProps } from "react";
import {
  ArrowDown as _ArrowDown,
  ArrowLeft as _ArrowLeft,
  ArrowRight as _ArrowRight,
  CalendarBlank as _CalendarBlank,
  CaretDown as _CaretDown,
  CaretRight as _CaretRight,
  Check as _Check,
  CircleNotch as _CircleNotch,
  Clock as _Clock,
  FileText as _FileText,
  MagnifyingGlass as _MagnifyingGlass,
  Minus as _Minus,
  Package as _Package,
  Play as _Play,
  Plus as _Plus,
  ShoppingCart as _ShoppingCart,
  Sparkle as _Sparkle,
  Trash as _Trash,
  UploadSimple as _UploadSimple,
  VideoCamera as _VideoCamera,
  Warning as _Warning,
  X as _X,
} from "@phosphor-icons/react/dist/ssr";

/** Phosphor, bold weight, through one wrapper so the look is set in one place. */
export type IconProps = SVGProps<SVGSVGElement> & { size?: number | string; weight?: string };
export type Icon = ComponentType<IconProps>;

const reg = (C: ComponentType<Record<string, unknown>>): Icon => {
  const Wrapped = (props: IconProps) => <C weight="bold" {...(props as Record<string, unknown>)} />;
  return Wrapped;
};

export const ArrowDown = reg(_ArrowDown);
export const ArrowLeft = reg(_ArrowLeft);
export const ArrowRight = reg(_ArrowRight);
export const Calendar = reg(_CalendarBlank);
export const ChevronDown = reg(_CaretDown);
export const ChevronRight = reg(_CaretRight);
export const Clock = reg(_Clock);
export const Check = reg(_Check);
export const Spinner = reg(_CircleNotch);
export const FileText = reg(_FileText);
export const Search = reg(_MagnifyingGlass);
export const Minus = reg(_Minus);
export const Package = reg(_Package);
export const Play = reg(_Play);
export const Plus = reg(_Plus);
export const Cart = reg(_ShoppingCart);
export const Sparkle = reg(_Sparkle);
export const Trash = reg(_Trash);
export const Upload = reg(_UploadSimple);
export const Video = reg(_VideoCamera);
export const Warning = reg(_Warning);
export const X = reg(_X);
