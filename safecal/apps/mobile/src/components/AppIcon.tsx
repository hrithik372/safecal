import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  HelpCircle,
  Home,
  Info,
  Lock,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  WifiOff,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react-native';
import { ICON_SIZE, ICON_STROKE } from '@/theme/tokens';

export const ICON_MAP = {
  alertTriangle: AlertTriangle,
  arrowRight: ArrowRight,
  bell: Bell,
  bellRing: BellRing,
  bookOpen: BookOpen,
  calendar: Calendar,
  check: Check,
  checkCircle: CheckCircle2,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  clock: Clock,
  download: Download,
  edit: Edit3,
  help: HelpCircle,
  home: Home,
  info: Info,
  lock: Lock,
  phone: Phone,
  plus: Plus,
  refresh: RefreshCw,
  search: Search,
  settings: Settings,
  shield: Shield,
  shieldCheck: ShieldCheck,
  trash: Trash2,
  user: User,
  wifiOff: WifiOff,
  x: X,
  xCircle: XCircle,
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
