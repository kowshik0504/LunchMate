import { useEffect } from 'react';
import { lookupTnSchoolCoordinates } from '../../data/tnSchoolsData';
import { haversineMeters } from '../../utils/roadRouting';

export const PLANS_CATALOG = [
  {
    id: 'weekly',
    name: '5-Day Trial Pass (Starter Week)',
    days: 5,
    basePricePerDay: 50,
    discount: 'No Long Commitment',
    popular: true,
    tier: 'trial',
    badge: '1-WEEK TRIAL',
    backupProtocol: 'Standard Corridor Backup',
    backupType: 'standard_corridor',
    features: [
      '5 school weekdays trial (Mon–Fri)',
      'Full 3-sec live GPS tracking & Double OTP Handshake',
      'Zero-Hunger school canteen guarantee included',
      'Upgrade seamlessly with credit rollover',
    ],
  },
  {
    id: 'monthly',
    name: '20-Day Standard Pass (Batched Route)',
    days: 20,
    basePricePerDay: 42,
    discount: 'Fair Dabbawala Route',
    popular: false,
    tier: 'standard',
    badge: 'MOST POPULAR',
    backupProtocol: 'Certified Route Buddy (Suresh 4.8★)',
    backupType: 'buddy',
    features: [
      'Monday to Friday corridor delivery (0–3 km base)',
      'Extra distance at only +₹8/km beyond 3 km',
      'Assigned verified primary rider + Pod Buddy Suresh standby',
      'Zero-Hunger Canteen Protection (₹100 voucher if delayed)',
    ],
  },
  {
    id: 'vip',
    name: '20-Day Premium VIP Pass (Dedicated 1:1)',
    days: 20,
    basePricePerDay: 58,
    discount: 'Express 10-Min Window',
    popular: false,
    tier: 'vip',
    badge: 'PRIORITY EXPRESS',
    backupProtocol: 'Exclusive 1:1 VIP Standby Solo Floater',
    backupType: 'solo_floater',
    features: [
      'Point-to-point dedicated solo transit (zero batching)',
      'Exclusive 1:1 VIP Standby Floater backup during emergency',
      'Optional toggle: Use Standard driver on emergency & save ₹16/day',
      '₹5,000 Transit Food & Milton/Vaya Tiffin replacement cover',
    ],
  },
  {
    id: 'quarterly',
    name: '60-Day Quarterly Pass (Same Driver Lock)',
    days: 60,
    basePricePerDay: 35,
    discount: 'Save ₹420 vs Standard',
    popular: false,
    tier: 'quarterly',
    badge: 'BEST VALUE (3 MONTHS)',
    backupProtocol: 'Permanent Same Driver Lock (Ramesh 4.9★)',
    backupType: 'locked_driver',
    features: [
      'Permanent Same Driver Lock: Ramesh assigned for entire term',
      'Lowest daily rate: Only ₹35/day across 60 school days',
      '8 Free Emergency Holiday Pauses (auto-extends validity)',
      'Direct school reception desk priority handover',
    ],
  },
];

export const useScrollReveal = (dependency) => {
  useEffect(() => {
    const selectors = '.reveal, .reveal-left, .reveal-right, .reveal-scale, .reveal-up';
    const els = document.querySelectorAll(selectors);
    els.forEach((el) => el.classList.remove('is-visible'));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -20px 0px' }
    );
    const timer = setTimeout(() => {
      els.forEach((el) => observer.observe(el));
    }, 50);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [dependency]);
};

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

export const KNOWN_SCHOOL_COORDINATES = {
  'DAV Higher Secondary School, Gopalapuram': { lat: 13.0524, lng: 80.2542, name: 'DAV Boys/Girls Gopalapuram' },
  'DPS Anna Nagar': { lat: 13.0900, lng: 80.2200, name: 'Delhi Public School Anna Nagar' },
  'KV Ashok Nagar': { lat: 13.0450, lng: 80.2200, name: 'Kendriya Vidyalaya Ashok Nagar' },
  'Velammal Surapet': { lat: 13.1200, lng: 80.1550, name: 'Velammal Surapet' },
  'Chettinad Vidyashram, R.A. Puram': { lat: 13.0232, lng: 80.2570, name: 'Chettinad Vidyashram R.A. Puram' },
  'National Public School, Gopalapuram': { lat: 13.0531, lng: 80.2555, name: 'NPS Gopalapuram' },
  'SBOA School, Anna Nagar': { lat: 13.0850, lng: 80.1980, name: 'SBOA Anna Nagar' },
};

export const getSchoolCoordinates = (schoolName, district = '') => {
  if (!schoolName) return null;
  const keys = Object.keys(KNOWN_SCHOOL_COORDINATES);
  const matched = keys.find(
    (k) => schoolName.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(schoolName.toLowerCase())
  );
  if (matched) return KNOWN_SCHOOL_COORDINATES[matched];
  return lookupTnSchoolCoordinates(schoolName, district || 'Chennai');
};

/**
 * Calculates driving road distance in km (~1.28x Haversine straight distance, min 0.5 km).
 */
export const calculateHaversineRoadDistance = (originLat, originLng, destLat, destLng) => {
  if (!originLat || !originLng || !destLat || !destLng) return 3.0;
  const straightM = haversineMeters([Number(originLat), Number(originLng)], [Number(destLat), Number(destLng)]);
  const roadKm = Math.round((straightM / 1000) * 1.28 * 10) / 10;
  return Math.max(0.5, roadKm);
};
