export const initialDrivers = [
  {
    id: "DRV-101",
    name: "Ramesh Kumar",
    phone: "+91 98765 43210",
    area: "Guindy, Chennai",
    vehicle: "TVS Jupiter (TN-07-BX-4421)",
    status: "Verified",
    rating: 4.9,
    tripsToday: 6,
    earningsToday: 510,
    documents: {
      aadhaar: "VERIFIED (XXXX-XXXX-4812)",
      license: "TN072021004921",
      pan: "ABCDE1234F",
      photo: "Selfie Verified"
    },
    isOnline: true,
    lat: 13.0067,
    lng: 80.2020
  },
  {
    id: "DRV-102",
    name: "Priya Sundaram",
    phone: "+91 98401 22334",
    area: "Adyar, Chennai",
    vehicle: "Honda Activa 6G (TN-09-CD-1102)",
    status: "Pending Verification",
    rating: 4.8,
    tripsToday: 0,
    earningsToday: 0,
    documents: {
      aadhaar: "UPLOADED (Need Review)",
      license: "TN092023008819",
      pan: "XYZPQ9876K",
      photo: "Selfie Uploaded"
    },
    isOnline: false,
    lat: 13.0012,
    lng: 80.2565
  },
  {
    id: "DRV-103",
    name: "Karthik Raja",
    phone: "+91 97910 88776",
    area: "Velachery, Chennai",
    vehicle: "Hero Splendor Plus (TN-10-AZ-9988)",
    status: "Verified",
    rating: 5.0,
    tripsToday: 8,
    earningsToday: 680,
    documents: {
      aadhaar: "VERIFIED (XXXX-XXXX-9901)",
      license: "TN102020003311",
      pan: "KLMNO5544R",
      photo: "Selfie Verified"
    },
    isOnline: true,
    lat: 12.9815,
    lng: 80.2180
  }
];

export const initialOrders = [];

export const subscriptionPlans = [
  {
    id: 'monthly',
    name: '20-Day Standard Pass (Batched Route)',
    pricePerDay: '₹42/day',
    discount: 'Fair Dabbawala Route',
    popular: true,
    badge: 'MOST POPULAR',
    features: [
      'Corridor delivery (0–3 km base)',
      'Assigned verified rider (Ramesh 4.9★)',
      'Zero-Hunger Canteen backup included',
      'Free pause on sick days & holidays'
    ]
  },
  {
    id: 'vip',
    name: '20-Day Premium VIP Pass (Dedicated 1:1)',
    pricePerDay: '₹58/day',
    discount: 'Express 10-Min Window',
    popular: false,
    badge: 'PRIORITY EXPRESS',
    features: [
      'Dedicated solo rider (zero batching)',
      'Guaranteed 10-min lunch bell window',
      'Exclusive 1:1 standby floater backup',
      '₹5,000 transit & tiffin container cover'
    ]
  },
  {
    id: 'quarterly_standard',
    name: '60-Day Quarterly Standard Pass (Main + Backup Driver)',
    pricePerDay: '₹38/day',
    discount: 'Save ₹240 vs Standard',
    popular: false,
    badge: 'QUARTERLY STANDARD',
    features: [
      'Confirmed Main Driver + Backup Driver lock all term',
      'Only ₹38/day across 60 school days',
      '5 Free Emergency Holiday Passes included',
      'School gate OTP priority handover'
    ]
  },
  {
    id: 'quarterly_premium',
    name: '60-Day Quarterly Premium Pass (Solo 1:1 + Backup Driver)',
    pricePerDay: '₹48/day',
    discount: 'Save ₹600 vs VIP',
    popular: false,
    badge: 'QUARTERLY PREMIUM',
    features: [
      'Solo 1:1 Main Driver + Dedicated Backup Driver',
      'Guaranteed 10-min lunch bell window at ₹48/day',
      '5 Free Emergency Holiday Passes included',
      '₹5,000 transit & tiffin cover + reception handover'
    ]
  },
  {
    id: 'weekly',
    name: '5-Day Trial Pass (Starter Week)',
    pricePerDay: '₹50/day',
    discount: 'No Long Commitment',
    popular: false,
    badge: '1-WEEK TRIAL',
    features: [
      '5 school weekdays trial test',
      'Live 3-sec GPS telemetry & Double OTP',
      'Zero-Hunger school canteen guarantee',
      '100% credit rollover on pass upgrade'
    ]
  }
];


