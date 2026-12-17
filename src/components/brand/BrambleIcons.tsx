/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bramble Product Icon System
 * Spec reference: Visual & UI System Guide Section 9 & Brand Identity Asset Pack
 */

import React from 'react';
import {
  Home,
  PlaySquare,
  Globe,
  LayoutGrid,
  Timer,
  Smartphone,
  Users,
  Inbox,
  Settings,
  ShieldCheck,
  RefreshCw,
  CloudOff,
  CheckCircle2,
  Ban,
  HelpCircle,
} from 'lucide-react';

export const BrambleLucideMap = {
  home: Home,
  videos: PlaySquare,
  browser: Globe,
  apps: LayoutGrid,
  screenTime: Timer,
  devices: Smartphone,
  family: Users,
  requests: Inbox,
  settings: Settings,
  protection: ShieldCheck,
  sync: RefreshCw,
  offline: CloudOff,
  approved: CheckCircle2,
  blocked: Ban,
  help: HelpCircle,
} as const;

export type BrambleIconName =
  | 'home-grove'
  | 'shield-guard'
  | 'sprout-progress'
  | 'circle-family'
  | 'compass-discover'
  | 'lock-haven'
  | 'eye-care'
  | 'timer-balance'
  | 'bell-calm'
  | 'filter-curated'
  | 'journal-leaf'
  | 'badge-seedling'
  | 'spark-curiosity'
  | 'chat-safe'
  | 'settings-tune';

interface BrambleIconProps extends React.SVGProps<SVGSVGElement> {
  name: BrambleIconName;
  size?: number;
  color?: string;
  accentColor?: string;
}

export const BrambleIcon: React.FC<BrambleIconProps> = ({
  name,
  size = 24,
  color = '#20392E',
  accentColor = '#A7D129',
  ...props
}) => {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true" {...props}>
      {name === 'home-grove' && (
        <>
          <path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20v-9.5z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 21v-6a3 3 0 0 1 6 0v6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="8.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'shield-guard' && (
        <>
          <path d="M12 3s6 2.5 9 3v6.5c0 5.5-4 8.5-9 9.5-5-1-9-4-9-9.5V6c3-.5 9-3 9-3z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 12.5l2 2 4-4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18" cy="5.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'sprout-progress' && (
        <>
          <path d="M12 21v-9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 15c-4.5 0-7-3-6-7 4 0 6 3 6 7z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 12c4 0 6-2.5 5.5-6-3.5 0-5.5 2.5-5.5 6z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 21h10" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="17.5" cy="5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'circle-family' && (
        <>
          <circle cx="9" cy="7" r="3" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3 18v-1a4 4 0 0 1 8 0v1" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="11" r="2.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 18.5a3.5 3.5 0 0 1 7 0v.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="17" cy="4.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'compass-discover' && (
        <>
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="1.5" fill={color} />
          <circle cx="18.5" cy="5.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'lock-haven' && (
        <>
          <rect x="5" y="10" width="14" height="11" rx="2.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 10V6.5a4 4 0 0 1 8 0V10" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="15" r="1.5" fill={color} />
          <circle cx="17.5" cy="4.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'eye-care' && (
        <>
          <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="3" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="13" cy="11" r="1.2" fill={accentColor} />
        </>
      )}
      {name === 'timer-balance' && (
        <>
          <circle cx="12" cy="13" r="8" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 9v4l2.5 2.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 2h4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18" cy="4" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'bell-calm' && (
        <>
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 8-3 8h18s-3-1-3-8" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10.3 20a2.5 2.5 0 0 0 3.4 0" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18.5" cy="4.5" r="2" fill={accentColor} />
        </>
      )}
      {name === 'filter-curated' && (
        <>
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18" cy="6" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'journal-leaf' && (
        <>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 1-2.5-2.5z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 11c-1.5 0-2.5-1-2-2.5 1.5 0 2.5 1 2 2.5z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="14" cy="7.5" r="1.2" fill={accentColor} />
        </>
      )}
      {name === 'badge-seedling' && (
        <>
          <path d="M12 2l2.6 3.8 4.6.4-3.1 3.5.9 4.6-4.2-2.1-4.2 2.1.9-4.6-3.1-3.5 4.6-.4z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 15l-1.5 7 5-2.5 5 2.5-1.5-7" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="7.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'spark-curiosity' && (
        <>
          <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18.5" cy="4.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'chat-safe' && (
        <>
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5 8.5 8.5 0 0 1 8.5 8.5z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9" cy="11.5" r="1" fill={color} />
          <circle cx="12" cy="11.5" r="1" fill={color} />
          <circle cx="15" cy="11.5" r="1" fill={color} />
          <circle cx="18.5" cy="5.5" r="1.5" fill={accentColor} />
        </>
      )}
      {name === 'settings-tune' && (
        <>
          <circle cx="12" cy="12" r="3" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="5" r="1.5" fill={accentColor} />
        </>
      )}
    </svg>
  );
};
