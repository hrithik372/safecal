import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Ban,
  Bell,
  BellRing,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CloudLightning,
  CloudRain,
  Download,
  Edit3,
  ExternalLink,
  Flame,
  FlaskConical,
  HeartPulse,
  HelpCircle,
  Home,
  Info,
  ListChecks,
  Lock,
  PackageCheck,
  Phone,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ThermometerSun,
  Trash2,
  User,
  UserCheck,
  WifiOff,
  X,
  XCircle,
  ZapOff,
  type LucideIcon,
} from 'lucide-react-native';
import { ICON_SIZE, ICON_STROKE } from '@/theme/tokens';

export const ICON_MAP = {
  activity: Activity,
  alertTriangle: AlertTriangle,
  arrowDown: ArrowDown,
  arrowRight: ArrowRight,
  arrowUp: ArrowUp,
  ban: Ban,
  bell: Bell,
  bellRing: BellRing,
  bookmark: Bookmark,
  bookmarkCheck: BookmarkCheck,
  bookOpen: BookOpen,
  calendar: Calendar,
  car: Car,
  check: Check,
  checkCircle: CheckCircle2,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  clipboardCheck: ClipboardCheck,
  clock: Clock,
  cloudLightning: CloudLightning,
  cloudRain: CloudRain,
  download: Download,
  edit: Edit3,
  externalLink: ExternalLink,
  flame: Flame,
  flaskConical: FlaskConical,
  heartPulse: HeartPulse,
  help: HelpCircle,
  home: Home,
  info: Info,
  listChecks: ListChecks,
  lock: Lock,
  packageCheck: PackageCheck,
  phone: Phone,
  plus: Plus,
  refresh: RefreshCw,
  repeat: Repeat,
  rotateCcw: RotateCcw,
  search: Search,
  settings: Settings,
  shield: Shield,
  shieldCheck: ShieldCheck,
  thermometerSun: ThermometerSun,
  trash: Trash2,
  user: User,
  userCheck: UserCheck,
  wifiOff: WifiOff,
  x: X,
  xCircle: XCircle,
  zapOff: ZapOff,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICON_MAP;
export type IconSizeToken = keyof typeof ICON_SIZE;

export interface AppIconProps {
  name: IconName;
  color: string;
  size?: IconSizeToken | number;
  strokeWidth?: number;
  crisis?: boolean;
}

/**
 * Single icon entry point enforcing consistent Lucide stroke weights
 * (1.75px calm mode, 2.25px high-contrast crisis mode).
 */
export function AppIcon({
  name,
  color,
  size = 'md',
  strokeWidth,
  crisis = false,
}: AppIconProps) {
  const Icon = ICON_MAP[name];
  const resolvedSize = typeof size === 'number' ? size : ICON_SIZE[size];
  const resolvedStroke = strokeWidth ?? (crisis ? ICON_STROKE.crisis : ICON_STROKE.calm);
  return <Icon size={resolvedSize} color={color} strokeWidth={resolvedStroke} />;
}
