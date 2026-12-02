import React from 'react';
import { User, Truck, ShieldCheck } from 'lucide-react';
import photo1 from '../../assets/Landing page photos/photo1_indian_feast.jpg';
import photo3 from '../../assets/Landing page photos/photo3_dining_spread.jpg';
import photo4 from '../../assets/Landing page photos/photo4_curry_spread.jpg';

/** Official brand SVG for 1-click Google sign-in / sign-up buttons. */
export const GoogleIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.15C3.25 21.36 7.33 24 12 24z" />
    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.26C.46 8.16 0 9.94 0 12s.46 3.84 1.26 5.42l4.02-3.15z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.25 2.64 1.26 6.58l4.02 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
  </svg>
);

export const SLIDES = [
  { id: 'photo1', src: photo1, title: 'Authentic Indian Feast' },
  { id: 'photo3', src: photo3, title: 'Home Kitchen Spread' },
  { id: 'photo4', src: photo4, title: 'Delicious Curry Spread' },
];

export const ROLES = [
  {
    id: 'parent',
    label: 'Parent',
    tagline: 'Track Lunch',
    portalTitle: 'Parent Portal',
    icon: User,
    color: '#F97316',
    glow: 'rgba(249,115,22,0.4)',
    bg: 'rgba(249,115,22,0.12)',
    border: 'rgba(249,115,22,0.4)',
    gradient: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)',
    credentials: { phone: '', password: '' },
  },
  {
    id: 'driver',
    label: 'Driver',
    tagline: 'Deliver & Earn',
    portalTitle: 'Driver Portal',
    icon: Truck,
    color: '#0D9488',
    glow: 'rgba(13,148,136,0.4)',
    bg: 'rgba(13,148,136,0.12)',
    border: 'rgba(13,148,136,0.4)',
    gradient: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)',
    credentials: { phone: '9123456780', password: 'driver123' },
  },
  {
    id: 'admin',
    label: 'Admin',
    tagline: 'Control Room',
    portalTitle: 'Admin Master Panel',
    icon: ShieldCheck,
    color: '#D97706',
    glow: 'rgba(217,119,6,0.4)',
    bg: 'rgba(217,119,6,0.12)',
    border: 'rgba(217,119,6,0.4)',
    gradient: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
    credentials: { phone: '9000000001', password: 'admin123' },
  },
];

export const GRADE_OPTIONS = [
  'LKG', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
  'Class 11', 'Class 12',
];

export const SECTION_OPTIONS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G',
  'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2',
  'Other / Custom',
];

export const LUNCH_TIME_OPTIONS = [
  '12:00 PM', '12:15 PM', '12:30 PM', '12:45 PM', '1:00 PM', '1:15 PM',
];
