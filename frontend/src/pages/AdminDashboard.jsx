import React, { useState, useEffect, useRef } from 'react';

import { useAppState } from '../context/AppStateContext';
import { ORDER_STATUSES, normalizeOrderStatus } from '../utils/deliveryConstants';
import { openDriverKycDoc } from '../services/authService';
import { ShieldCheck, AlertTriangle, Send, Check, FileText, BarChart3, Bike, Bot, CheckCircle2, GraduationCap, MapPin, ExternalLink, X, Building2 } from 'lucide-react';
import { AdminHeroVisual } from '../components/AdminHeroVisual';
import { AuroraBackdrop } from '../components/ui/GoldenHourGlass';

const useScrollReveal = (dependency) => {
  useEffect(() => {
    const selectors = '.reveal, .reveal-left, .reveal-right, .reveal-scale, .reveal-up';
    const els = document.querySelectorAll(selectors);
    els.forEach(el => el.classList.remove('is-visible'));

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });

    setTimeout(() => { els.forEach(el => observer.observe(el)); }, 50);
    return () => observer.disconnect();
  }, [dependency]);
};

export const AdminDashboard = () => {
  
  const { 
    darkMode, 
    drivers = [], 
    verifyDriverStatus, 
    orders = [], 
    escalatedChats = [], 
    resolveEscalatedChat, 
    showToast,
    pendingSchools = [],
    approvedSchools = [],
    approveCustomSchool,
    rejectCustomSchool,
  } = useAppState() || {};

  const STATUS = ORDER_STATUSES;
  const normStatus = normalizeOrderStatus;

  const [activeTab, setActiveTab] = useState('verification');
  const [selectedChatId, setSelectedChatId] = useState(escalatedChats[0]?.id || null);
  const [adminReplyText, setAdminReplyText] = useState('');
  const selectedChat = escalatedChats.find((c) => c.id === selectedChatId) || escalatedChats[0] || null;
  const [reviewingDriver, setReviewingDriver] = useState(null);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (['verification', 'schoolApprovals', 'orders', 'support', 'finances'].includes(hash)) {
        setActiveTab(hash);
      }
    };
    window.addEventListener('hashchange', handleHash);
    handleHash();
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useScrollReveal(activeTab);

  const pendingDrivers = drivers.filter((d) => d.status === 'Pending Verification');
  const verifiedDrivers = drivers.filter((d) => d.status === 'Verified');
  const rejectedDrivers = drivers.filter((d) => d.status === 'Rejected');

  // Dynamic platform analytics derived strictly from live orders state
  const totalOrdersCount = orders.length;
  const deliveredOrders = orders.filter((o) => normStatus(o.status) === STATUS.DELIVERED);
  const grossRevenue = orders.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
  const settledGrossRevenue = deliveredOrders.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
  const driverPayouts = deliveredOrders.reduce((sum, o) => sum + Math.round((Number(o.price) || 0) * 0.85), 0);
  const netCommission = settledGrossRevenue - driverPayouts;
  const avgOrderValue = totalOrdersCount > 0 ? Math.round(grossRevenue / totalOrdersCount) : 0;

  const handleSendAdminReply = (resolveAfter = true, customText = null) => {
    const textToSend = (customText ?? adminReplyText).trim();
    if (!selectedChat || !textToSend) return;
    resolveEscalatedChat(selectedChat.id, textToSend, !resolveAfter);
    if (!customText) setAdminReplyText('');
    showToast(resolveAfter ? `Ticket #${selectedChat.id} resolved.` : `Reply sent on #${selectedChat.id}.`);
  };

  const handleResolveChat = (e) => {
    e.preventDefault();
    handleSendAdminReply(true);
  };

  const headerRef = useRef(null);
  const handleHeaderMouse = (e) => {
    if (!headerRef.current) return;
    const { clientX, clientY, currentTarget } = e;
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const x = ((clientX - left) / width  - 0.5) * 12;
    const y = ((clientY - top)  / height - 0.5) * 12;
    headerRef.current.style.transform = `perspective(1000px) rotateX(${-y}deg) rotateY(${x}deg) scale(1.01)`;
  };
  const handleHeaderLeave = () => {
    if (headerRef.current)
      headerRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)';
  };

  return (
    <div className="lm-aurora-shell" style={{ minHeight: '100dvh', padding: 'clamp(16px, 3vw, 40px) 0 calc(64px + env(safe-area-inset-bottom, 0px))' }}>
      <AuroraBackdrop />
      <div className="noise-overlay" />
      <div className="container" style={{ position: 'relative', zIndex: 1 }}>
        
        {/* Hero Section */}
        <div className="lm-hero-grid" style={{ marginBottom: 'clamp(32px, 5vw, 60px)', marginTop: 16 }}>
          {/* Left Text */}
          <div>
            <div className="section-badge reveal" style={{ marginBottom: 20, background: 'rgba(217,119,6,0.1)', color: '#D97706', borderColor: 'rgba(217,119,6,0.2)' }}>
              Master Control Panel
            </div>
            
            <h1 className="reveal reveal-delay-1" style={{ fontSize: 'clamp(2rem, 5vw, 3.6rem)', marginBottom: 16, lineHeight: 1.05 }}>
              Platform Operations <br />
              <span className="grad-saffron italic-serif">At a Glance.</span>
            </h1>

            <p className="reveal reveal-delay-2" style={{ color: 'var(--text-muted)', fontSize: '1.05rem', maxWidth: 440, marginBottom: 28, lineHeight: 1.6 }}>
              Oversee the entire LunchMate network. From driver approvals to live AI support escalations.
            </p>

            <div className="reveal reveal-delay-3" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <div style={{ 
                background: 'var(--bg-card-warm)', border: '1px solid var(--border-light)', 
                padding: '12px 24px', borderRadius: 99, fontSize: '0.9rem',
                display: 'flex', alignItems: 'center', gap: 10,
                boxShadow: '0 8px 24px rgba(26,18,11,0.06)'
              }}>
                <span className="animate-pulse-dot" style={{ width: 8, height: 8, borderRadius: '50%', background: '#15803D', display: 'inline-block' }} />
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>System Health:</span> <strong style={{ color: '#15803D' }}>100% Operational</strong>
              </div>
            </div>
            
            <div className="reveal reveal-delay-4" style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ 
                background: 'rgba(217,119,6,0.1)', color: '#D97706', 
                border: '1px solid rgba(217,119,6,0.2)', fontSize: '0.72rem', 
                padding: '4px 12px', borderRadius: 99, fontWeight: 700,
                letterSpacing: '0.06em'
              }}>🔒 ENCRYPTED SESSION</span>
            </div>
          </div>

          {/* Right Visual */}
          <div className="reveal-scale">
            <AdminHeroVisual />
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="reveal reveal-delay-1 lm-tab-bar" style={{ marginBottom: 30, borderBottom: '1px solid var(--border-light)', paddingBottom: 14 }}>
          {[
            { id: 'verification', label: <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileText size={16} /> Driver Approvals ({pendingDrivers.length})</span> },
            { id: 'schoolApprovals', label: <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><GraduationCap size={16} /> Unlisted Schools ({pendingSchools.length})</span> },
            { id: 'finances', label: <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><BarChart3 size={16} /> Finances &amp; Revenue Split</span> },
            { id: 'orders', label: <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Bike size={16} /> Live Fleet Monitor ({orders.length})</span> },
            { id: 'support', label: <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Bot size={16} /> AI Inbox ({escalatedChats.filter(c => String(c.status || '').toLowerCase() === 'open').length})</span> }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                window.location.hash = tab.id;
              }}
              style={{
                background: activeTab === tab.id
                  ? (darkMode ? 'linear-gradient(135deg, #D97706 0%, #B45309 100%)' : '#1A120B')
                  : 'transparent',
                border: activeTab === tab.id && darkMode ? '1px solid rgba(251, 191, 36, 0.4)' : 'none',
                color: activeTab === tab.id ? '#FFFFFF' : 'var(--text-muted)',
                padding: '10px 20px', borderRadius: 99,
                fontSize: '0.9rem', fontFamily: 'var(--font-ui)',
                fontWeight: activeTab === tab.id ? 700 : 600,
                cursor: 'pointer', transition: 'all 0.3s var(--ease-spring)',
                boxShadow: activeTab === tab.id
                  ? (darkMode ? '0 6px 20px rgba(217, 119, 6, 0.35)' : '0 8px 24px rgba(26,18,11,0.2)')
                  : 'none'
              }}
              onMouseOver={e => { if(activeTab !== tab.id) e.currentTarget.style.color = 'var(--text-heading)' }}
              onMouseOut={e => { if(activeTab !== tab.id) e.currentTarget.style.color = 'var(--text-muted)' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        
        {/* TAB 1: KYC */}
        {activeTab === 'verification' && (
          <div>
            {reviewingDriver ? (
              <div className="reveal">
                <button onClick={() => setReviewingDriver(null)} className="btn-outline" style={{ marginBottom: 24, padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  ← Back to Approvals
                </button>
                <div className="card" style={{ padding: 'clamp(20px, 3.5vw, 40px)', border: '1px solid rgba(249,115,22,0.3)', position: 'relative' }}>
                  <span style={{ position: 'absolute', top: 'clamp(16px, 3vw, 32px)', right: 'clamp(16px, 3vw, 32px)', background: 'rgba(249,115,22,0.1)', color: '#F97316', padding: '6px 14px', borderRadius: 12, fontSize: '0.82rem', fontWeight: 600 }}>
                    In Review
                  </span>
                  <h3 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 2rem)', fontFamily: 'var(--font-display)', marginBottom: 8, color: 'var(--text-heading)', paddingRight: 96 }}>{reviewingDriver.name}</h3>
                  <p style={{ color: '#F97316', marginBottom: 28, fontWeight: 600 }}>{reviewingDriver.area} • {reviewingDriver.phone}</p>
                  
                  <div className="lm-grid-2" style={{ marginBottom: 32 }}>
                    <div style={{ background: 'var(--bg-card-warm)', padding: 24, borderRadius: 16, border: '1px solid var(--border-light)' }}>
                      <h4 style={{ marginBottom: 20, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Bike size={18} /> Vehicle Information
                      </h4>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                        Model & Registration:<br/>
                        <strong style={{ color: 'var(--text-heading)', fontSize: '1.1rem', display: 'inline-block', marginTop: 6 }}>{reviewingDriver.vehicle}</strong>
                      </div>
                    </div>
                    
                    <div style={{ background: 'var(--bg-card-warm)', padding: 24, borderRadius: 16, border: '1px solid var(--border-light)' }}>
                      <h4 style={{ marginBottom: 20, color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <FileText size={18} /> Identity Documents
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {[
                          { label: 'Aadhaar', file: reviewingDriver.documents?.aadhaar, accent: '#EA580C' },
                          { label: 'License', file: reviewingDriver.documents?.license, accent: 'var(--text-heading)' },
                          { label: 'PAN', file: reviewingDriver.documents?.pan, accent: 'var(--text-heading)' },
                        ].map((doc) => (
                          <div key={doc.label} style={{ padding: '12px 16px', background: 'var(--bg-base)', border: '1px solid var(--border-medium)', borderRadius: 12, fontSize: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                            <span style={{ color: 'var(--text-muted)' }}>{doc.label}</span>
                            {doc.file ? (
                              <button
                                type="button"
                                onClick={() => openDriverKycDoc(doc.file).catch((err) => showToast(err.message, 'error'))}
                                style={{ background: 'rgba(13,148,136,0.12)', color: '#0D9488', border: '1px solid rgba(13,148,136,0.3)', borderRadius: 8, padding: '5px 10px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                              >
                                <ExternalLink size={13} /> {doc.file}
                              </button>
                            ) : (
                              <strong style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>Not uploaded</strong>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <button 
                      type="button"
                      onClick={() => { 
                        verifyDriverStatus(reviewingDriver.id, 'Verified'); 
                        setReviewingDriver(null);
                      }} 
                      className="btn-primary" 
                      style={{ flex: 1, justifyContent: 'center', background: '#15803D', padding: '16px', fontSize: '1.05rem' }}
                    >
                      <Check size={20} style={{ marginRight: 8 }} /> Approve & Activate
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        verifyDriverStatus(reviewingDriver.id, 'Rejected');
                        setReviewingDriver(null);
                      }} 
                      className="btn-outline" 
                      style={{ padding: '16px 32px', borderColor: 'rgba(239,68,68,0.4)', color: '#EF4444', fontSize: '1.05rem' }}
                    >
                      Reject Application
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <h3 className="reveal-left" style={{ fontSize: '1.4rem', fontFamily: 'var(--font-display)', marginBottom: 20, color: 'var(--text-heading)' }}>Pending Driver Approvals</h3>
                
                {pendingDrivers.length === 0 ? (
                  <div className="card reveal-scale" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                    <CheckCircle2 size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} color="#15803D" /> All submitted driver KYC applications have been reviewed!
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 24 }}>
                    {pendingDrivers.map((drv, i) => (
                      <div key={drv.id} className={'card reveal-scale reveal-delay-' + ((i%3)+1) + ' card-lift'} style={{ padding: 26, border: '1px solid rgba(249,115,22,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                          <div>
                            <h4 style={{ color: 'var(--text-heading)', fontSize: '1.15rem', fontFamily: 'var(--font-display)' }}>{drv.name}</h4>
                            <span style={{ color: '#F97316', fontSize: '0.8rem' }}>{drv.area} • {drv.phone}</span>
                          </div>
                          <span style={{ background: 'rgba(249,115,22,0.1)', color: '#F97316', padding: '4px 12px', borderRadius: 12, fontSize: '0.75rem', fontWeight: 600, height: 'fit-content' }}>
                            Action Required
                          </span>
                        </div>

                        <div style={{ background: 'var(--bg-card-warm)', padding: 18, borderRadius: 16, fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8, border: '1px solid var(--border-light)' }}>
                          <div> Vehicle: <strong style={{ color: 'var(--text-heading)' }}>{drv.vehicle || drv.vehicleModel || 'Not set'}</strong></div>
                          <div> Aadhaar: <strong style={{ color: '#F97316' }}>{drv.documents?.aadhaar || 'Not uploaded'}</strong></div>
                          <div> Driving License: <strong style={{ color: 'var(--text-heading)' }}>{drv.documents?.license || 'Not uploaded'}</strong></div>
                          <div> PAN: <strong style={{ color: 'var(--text-heading)' }}>{drv.documents?.pan || 'Not uploaded'}</strong></div>
                        </div>

                        <button onClick={() => setReviewingDriver(drv)} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                           Review Application →
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <h3 className="reveal-left" style={{ fontSize: '1.4rem', fontFamily: 'var(--font-display)', margin: '48px 0 20px', color: 'var(--text-heading)' }}>Active Verified Drivers ({verifiedDrivers.length})</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16 }}>
                  {verifiedDrivers.map((drv, i) => (
                    <div key={drv.id} className={'card reveal-up reveal-delay-' + ((i%5)+1) + ' card-lift'} style={{ padding: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ color: 'var(--text-heading)', fontWeight: 700, fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>{drv.name}</span>
                        <span style={{ color: '#15803D', fontSize: '0.8rem', fontWeight: 600 }}>⭐ {drv.rating}</span>
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{drv.area} • Trips Today: {drv.tripsToday}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB: UNLISTED SCHOOL VERIFICATIONS & REGISTRY APPROVALS */}
        {activeTab === 'schoolApprovals' && (
          <div>
            {/* Top Metric Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 32 }}>
              <div className="card reveal-scale card-lift" style={{ padding: 22, background: 'rgba(249,115,22,0.04)', border: '1px solid rgba(249,115,22,0.25)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem', fontWeight: 600 }}>Pending School Verifications</span>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 700, color: '#F97316', margin: '6px 0 2px' }}>
                  {pendingSchools.length}
                </div>
                <span style={{ fontSize: '0.74rem', color: '#EA580C', fontWeight: 600 }}>Requires gate location verification</span>
              </div>

              <div className="card reveal-scale reveal-delay-1 card-lift" style={{ padding: 22, background: 'rgba(16,185,129,0.04)', border: '1px solid rgba(16,185,129,0.25)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem', fontWeight: 600 }}>Approved & Added to Registry</span>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 700, color: '#10B981', margin: '6px 0 2px' }}>
                  {approvedSchools.length}
                </div>
                <span style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 600 }}>Active in district dropdowns</span>
              </div>

              <div className="card reveal-scale reveal-delay-2 card-lift" style={{ padding: 22, background: 'rgba(59,130,246,0.04)', border: '1px solid rgba(59,130,246,0.25)' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem', fontWeight: 600 }}>All TN Districts</span>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 700, color: '#3B82F6', margin: '6px 0 2px' }}>
                  38
                </div>
                <span style={{ fontSize: '0.74rem', color: '#2563EB', fontWeight: 600 }}>Tamil Nadu district registry</span>
              </div>
            </div>

            {/* Pending Approvals Section */}
            <div style={{ marginBottom: 40 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 className="reveal-left" style={{ fontSize: '1.4rem', fontFamily: 'var(--font-display)', color: 'var(--text-heading)', margin: 0 }}>
                    Unlisted School Verification Queue
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
                    Inspect the submitted school entrance on Google Maps, verify GPS coordinates, and approve into the official registry.
                  </p>
                </div>
                <span style={{
                  background: pendingSchools.length > 0 ? 'rgba(249,115,22,0.15)' : 'rgba(16,185,129,0.15)',
                  color: pendingSchools.length > 0 ? '#EA580C' : '#10B981',
                  padding: '6px 16px', borderRadius: 99, fontSize: '0.8rem', fontWeight: 700
                }}>
                  {pendingSchools.length} Pending Approval
                </span>
              </div>

              {pendingSchools.length === 0 ? (
                <div className="card reveal-scale" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', borderRadius: 16 }}>
                  <CheckCircle2 size={24} style={{ verticalAlign: 'middle', marginRight: 8, color: '#10B981' }} />
                  All unlisted school submissions have been verified and approved into the registry!
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
                  {pendingSchools.map((sch) => (
                    <div
                      key={sch.id}
                      className="card card-lift reveal-scale"
                      style={{
                        padding: 24,
                        border: '1.5px solid rgba(249,115,22,0.35)',
                        borderRadius: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div>
                        {/* Header Badges */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
                          <div>
                            <span style={{
                              background: 'rgba(249,115,22,0.12)',
                              color: '#EA580C',
                              padding: '3px 10px',
                              borderRadius: 8,
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em'
                            }}>
                              {sch.district} • {sch.board}
                            </span>
                            <h4 style={{ color: 'var(--text-heading)', fontSize: '1.18rem', fontFamily: 'var(--font-display)', margin: '8px 0 2px' }}>
                              {sch.name}
                            </h4>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <MapPin size={13} style={{ color: '#EA580C' }} /> {sch.area || sch.district}
                            </span>
                          </div>
                          <span style={{
                            background: 'rgba(234, 88, 12, 0.12)',
                            color: '#EA580C',
                            padding: '4px 10px',
                            borderRadius: 10,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            whiteSpace: 'nowrap'
                          }}>
                            Pending Review
                          </span>
                        </div>

                        {/* Submitter & GPS Details */}
                        <div style={{
                          background: 'var(--bg-card-warm)',
                          padding: 14,
                          borderRadius: 12,
                          fontSize: '0.82rem',
                          color: 'var(--text-muted)',
                          margin: '14px 0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          border: '1px solid var(--border-light)'
                        }}>
                          <div>
                            Submitted By: <strong style={{ color: 'var(--text-heading)' }}>{sch.submittedBy}</strong> ({sch.studentName} — {sch.studentClass})
                          </div>
                          <div>
                            GPS Coordinates:{' '}
                            <strong style={{ color: '#10B981', fontFamily: 'monospace' }}>
                              {Number.isFinite(Number(sch.lat)) && Number.isFinite(Number(sch.lng))
                                ? `${Number(sch.lat).toFixed(4)}°N, ${Number(sch.lng).toFixed(4)}°E`
                                : 'Coordinates pending'}
                            </strong>
                          </div>
                          <div>
                            Submitted: <span style={{ color: 'var(--text-light)' }}>{sch.submittedAt}</span>
                          </div>
                        </div>

                        {/* Google Maps External Verification Button */}
                        <div style={{ marginBottom: 18 }}>
                          <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', color: '#EA580C', marginBottom: 5 }}>
                            Google Maps Link (Parent Submitted Gate)
                          </label>
                          <a
                            href={sch.mapsLink}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '8px 14px',
                              borderRadius: 10,
                              background: darkMode ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                              border: '1px solid var(--border-medium)',
                              color: '#3B82F6',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                              maxWidth: '100%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                            title="Click to open gate in Google Maps"
                          >
                            <ExternalLink size={14} /> Open in Google Maps (Verify Gate) ↗
                          </a>
                        </div>
                      </div>

                      {/* Approval Actions */}
                      <div style={{ display: 'flex', gap: 10, marginTop: 12, paddingTop: 14, borderTop: '1px solid var(--border-light)' }}>
                        <button
                          type="button"
                          onClick={() => approveCustomSchool(sch.id)}
                          className="btn-primary"
                          style={{
                            flex: 1,
                            justifyContent: 'center',
                            background: '#15803D',
                            padding: '12px 16px',
                            fontSize: '0.88rem',
                            borderRadius: 12
                          }}
                        >
                          <Check size={16} style={{ marginRight: 6 }} /> Approve & Add to School Registry
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectCustomSchool(sch.id)}
                          className="btn-outline"
                          style={{
                            padding: '12px 16px',
                            borderColor: 'rgba(239,68,68,0.4)',
                            color: '#EF4444',
                            fontSize: '0.88rem',
                            borderRadius: 12
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Approved Registry Directory */}
            {approvedSchools.length > 0 && (
              <div>
                <h3 className="reveal-left" style={{ fontSize: '1.3rem', fontFamily: 'var(--font-display)', color: 'var(--text-heading)', marginBottom: 16 }}>
                  Active Approved Schools in Registry ({approvedSchools.length})
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
                  {approvedSchools.map((sch) => (
                    <div
                      key={sch.id}
                      className="card card-lift"
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        border: '1px solid rgba(16,185,129,0.3)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ color: 'var(--text-heading)', fontWeight: 700, fontSize: '0.98rem' }}>
                            {sch.name}
                          </span>
                        </div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                          {sch.district} • {sch.board} • {sch.area || 'Verified Area'}
                        </div>
                      </div>
                      <span style={{
                        background: 'rgba(16,185,129,0.12)',
                        color: '#10B981',
                        padding: '4px 10px',
                        borderRadius: 8,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}>
                        <CheckCircle2 size={13} /> In Registry
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: FINANCES & REVENUE SPLIT */}
        {activeTab === 'finances' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 24, marginBottom: 36 }}>
            <div className="card reveal-scale reveal-delay-1 card-lift" style={{ padding: 26, background: 'rgba(249,115,22,0.03)' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Total Network Orders</span>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.4rem', fontWeight: 700, color: '#F97316', margin: '8px 0 4px' }}>{totalOrdersCount}</div>
              <span style={{ fontSize: '0.75rem', color: '#15803D' }}>{deliveredOrders.length} Gate-OTP settled • {rejectedDrivers.length} rejected KYC</span>
            </div>
            <div className="card reveal-scale reveal-delay-2 card-lift" style={{ padding: 26, background: 'rgba(217,119,6,0.03)' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Platform Gross Order Value</span>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.4rem', fontWeight: 700, color: '#D97706', margin: '8px 0 4px' }}>₹{grossRevenue}</div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>Average ₹{avgOrderValue} / order</span>
            </div>
            <div className="card reveal-scale reveal-delay-3 card-lift" style={{ padding: 26, background: 'rgba(21,128,61,0.03)' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Driver Payouts Settled (85%)</span>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.4rem', fontWeight: 700, color: '#15803D', margin: '8px 0 4px' }}>₹{driverPayouts}</div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>Credited upon Gate OTP verification</span>
            </div>
            <div className="card reveal-scale reveal-delay-4 card-lift" style={{ padding: 26, background: 'rgba(13,148,136,0.03)' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Net Platform Commission (15%)</span>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.4rem', fontWeight: 700, color: '#0D9488', margin: '8px 0 4px' }}>₹{netCommission}</div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>From settled deliveries</span>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE FLEET */}
        {activeTab === 'orders' && (
          <div className="card reveal" style={{ padding: 'clamp(16px, 3.5vw, 36px)' }}>
            <h3 style={{ fontSize: 'clamp(1.15rem, 2.5vw, 1.4rem)', fontFamily: 'var(--font-display)', marginBottom: 24, color: 'var(--text-heading)' }}>Live Deliveries Fleet Overview</h3>
            <div className="lm-table-scroll">
            <table className="premium-table reveal-up reveal-delay-1">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Parent</th>
                  <th>Student & Destination</th>
                  <th>Driver</th>
                  <th>Pickup OTP</th>
                  <th>Gate OTP</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '28px 14px', color: 'var(--text-muted)' }}>
                      No active or historical orders yet.
                    </td>
                  </tr>
                ) : orders.map((ord) => {
                  const st = normStatus(ord.status);
                  return (
                  <tr key={ord.id}>
                    <td style={{ color: '#F97316', fontWeight: 700 }}>{ord.id}</td>
                    <td>{ord.parentName}</td>
                    <td>{ord.studentName} ({ord.schoolName})</td>
                    <td style={{ color: '#0D9488', fontWeight: 600 }}>{ord.driverName || 'Unassigned'}</td>
                    <td style={{ letterSpacing: '2px', color: '#D97706', fontWeight: 700 }}>{ord.pickupOtp || '—'}</td>
                    <td style={{ letterSpacing: '2px', color: '#0D9488', fontWeight: 700 }}>{ord.gateOtp || ord.deliveryOtp || '—'}</td>
                    <td>
                      <span style={{ 
                        background: st === STATUS.DELIVERED ? 'rgba(21,128,61,0.1)' : 'rgba(249,115,22,0.1)', 
                        color: st === STATUS.DELIVERED ? '#15803D' : '#F97316', 
                        padding: '4px 10px', borderRadius: 12, fontSize: '0.78rem', fontWeight: 700 
                      }}>
                        {st}
                      </span>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* TAB 4: AI SUPPORT */}
        {activeTab === 'support' && (
          <div className="lm-split-1-15">
            
            {/* Left Queue */}
            <div className="card reveal-left" style={{ padding: 24, background: 'var(--bg-card-warm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <h4 style={{ color: '#D97706', fontSize: '1.1rem', fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertTriangle size={18} /> Support Queue ({escalatedChats.length})
                </h4>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#EA580C' }}>
                  {escalatedChats.filter((c) => String(c.status || '').toLowerCase() === 'open').length} Open
                </span>
              </div>

              {escalatedChats.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  No escalated support tickets right now.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {escalatedChats.map((chat) => {
                    const isSelected = selectedChat?.id === chat.id;
                    const priColor =
                      chat.priority === 'CRITICAL'
                        ? '#DC2626'
                        : chat.priority === 'HIGH'
                        ? '#EA580C'
                        : '#0D9488';
                    return (
                      <div
                        key={chat.id}
                        data-testid={`escalated-ticket-${chat.id}`}
                        onClick={() => setSelectedChatId(chat.id)}
                        className="card-lift"
                        style={{
                          background: isSelected ? 'rgba(217,119,6,0.1)' : 'var(--bg-card)',
                          border: isSelected ? '1px solid rgba(217,119,6,0.45)' : '1px solid var(--border-light)',
                          borderRadius: 16,
                          padding: 16,
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          boxShadow: isSelected ? '0 8px 24px rgba(217,119,6,0.15)' : 'var(--shadow-sm)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                          <strong style={{ color: 'var(--text-heading)', fontSize: '0.92rem' }}>
                            {chat.userName || chat.parentName || 'User'} ({chat.userRole || 'Parent'})
                          </strong>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              color: String(chat.status || '').toLowerCase() === 'open' ? '#F97316' : '#15803D',
                              fontWeight: 700,
                            }}
                          >
                            {chat.status}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: priColor, background: `${priColor}18`, padding: '2px 7px', borderRadius: 99 }}>
                            {String(chat.priority || 'NORMAL').toUpperCase()}
                          </span>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            #{chat.id}
                          </span>
                          {chat.orderId && (
                            <span style={{ fontSize: '0.7rem', color: '#D97706', fontWeight: 600 }}>
                              Order #{chat.orderId}
                            </span>
                          )}
                        </div>

                        <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: 0 }}>
                          {chat.reason || chat.category || 'Support Inquiry'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Chat Takeover */}
            {selectedChat ? (
              <div className="card reveal-right reveal-delay-1" style={{ padding: 26, display: 'flex', flexDirection: 'column', minHeight: 580, maxHeight: 720 }}>
                <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: 14, marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <h4 style={{ color: 'var(--text-heading)', fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: 0 }}>
                        {selectedChat.userName} • #{selectedChat.id}
                      </h4>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                        <span>Role: <strong>{selectedChat.userRole}</strong></span>
                        <span>Phone: <strong>{selectedChat.userPhone || 'Not Provided'}</strong></span>
                        {selectedChat.orderId && <span>Order: <strong>#{selectedChat.orderId}</strong></span>}
                        {selectedChat.schoolName && <span>School: <strong>{selectedChat.schoolName}</strong></span>}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        padding: '4px 10px',
                        borderRadius: 99,
                        background: selectedChat.priority === 'CRITICAL' ? 'rgba(220,38,38,0.14)' : selectedChat.priority === 'HIGH' ? 'rgba(234,88,12,0.14)' : 'rgba(13,148,136,0.14)',
                        color: selectedChat.priority === 'CRITICAL' ? '#DC2626' : selectedChat.priority === 'HIGH' ? '#EA580C' : '#0D9488',
                      }}
                    >
                      {selectedChat.priority || 'NORMAL'} PRIORITY
                    </span>
                  </div>

                  {/* Structured Policy Hint & Evidence */}
                  {selectedChat.policyHint && (
                    <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 12, background: 'rgba(217,119,6,0.09)', border: '1px solid rgba(217,119,6,0.28)', fontSize: '0.8rem', color: 'var(--text-heading)' }}>
                      <strong style={{ color: '#D97706' }}>Policy Playbook:</strong> {selectedChat.policyHint}
                    </div>
                  )}

                  {(() => {
                    const detailObj =
                      typeof selectedChat.collectedDetails === 'object' && selectedChat.collectedDetails !== null
                        ? selectedChat.collectedDetails
                        : null;
                    const detailNote =
                      typeof selectedChat.collectedDetails === 'string'
                        ? selectedChat.collectedDetails
                        : detailObj?.note || '';
                    const detailUtr = selectedChat.utrRef || detailObj?.utrRef || '';
                    if (!detailNote && !detailUtr && !selectedChat.evidencePhoto && !detailObj?.subscriptionPlan) {
                      return null;
                    }
                    return (
                      <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-body)' }}>
                        {detailUtr && (
                          <span style={{ background: 'var(--bg-card-warm)', padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                            UTR: <strong>{detailUtr}</strong>
                          </span>
                        )}
                        {detailNote && (
                          <span style={{ background: 'var(--bg-card-warm)', padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                            Note: {detailNote}
                          </span>
                        )}
                        {detailObj?.subscriptionPlan && detailObj.subscriptionPlan !== 'None' && (
                          <span style={{ background: 'var(--bg-card-warm)', padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                            Plan: {detailObj.subscriptionPlan} • Wallet ₹{detailObj.walletBalance ?? 0}
                          </span>
                        )}
                        {selectedChat.evidencePhoto && (
                          <img
                            src={selectedChat.evidencePhoto}
                            alt="Customer attachment"
                            style={{ width: 52, height: 52, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border-light)' }}
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Transcript */}
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16, paddingRight: 6 }}>
                  {(selectedChat.messages || []).map((m, idx) => {
                    const msgSender = m.sender || m.role || 'user';
                    return (
                    <div
                      key={idx}
                      style={{
                        alignSelf: msgSender === 'admin' ? 'flex-end' : 'flex-start',
                        background:
                          msgSender === 'user'
                            ? 'var(--bg-card-warm)'
                            : msgSender === 'admin'
                            ? '#0D9488'
                            : 'rgba(217,119,6,0.1)',
                        padding: '11px 15px',
                        borderRadius: 16,
                        fontSize: '0.86rem',
                        maxWidth: '82%',
                        color: msgSender === 'admin' ? 'white' : 'var(--text-heading)',
                        border: msgSender === 'user' ? '1px solid var(--border-light)' : 'none',
                      }}
                    >
                      <div style={{ fontSize: '0.68rem', color: msgSender === 'admin' ? 'rgba(255,255,255,0.75)' : 'var(--text-light)', fontWeight: 700, marginBottom: 4 }}>
                        {String(msgSender).toUpperCase()} {m.timestamp ? `• ${m.timestamp}` : ''}
                      </div>
                      {m.photo && (
                        <img
                          src={m.photo}
                          alt="Attachment"
                          style={{ maxWidth: 180, maxHeight: 120, borderRadius: 8, marginBottom: 6, display: 'block', objectFit: 'cover' }}
                        />
                      )}
                      {m.text || m.content}
                    </div>
                    );
                  })}
                </div>

                {String(selectedChat.status || '').toLowerCase() === 'open' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {/* Quick Admin Macros */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        'Coordinating with assigned rider right now.',
                        'Verified UPI UTR & activated pass manually.',
                        'Issued Zero-Hunger ₹100 wallet credit.',
                      ].map((macro) => (
                        <button
                          key={macro}
                          type="button"
                          onClick={() => setAdminReplyText(macro)}
                          style={{
                            background: 'var(--bg-card-warm)',
                            border: '1px solid var(--border-light)',
                            borderRadius: 99,
                            padding: '5px 11px',
                            fontSize: '0.73rem',
                            fontWeight: 600,
                            color: 'var(--text-body)',
                            cursor: 'pointer',
                          }}
                        >
                          {macro}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleResolveChat} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      <input
                        type="text"
                        placeholder="Type Official Specialist Reply..."
                        value={adminReplyText}
                        onChange={(e) => setAdminReplyText(e.target.value)}
                        className="field-input"
                        style={{ flex: 1, minWidth: 200, padding: '12px 16px' }}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => handleSendAdminReply(false)}
                        style={{
                          background: 'var(--bg-card-warm)',
                          border: '1px solid var(--border-light)',
                          color: 'var(--text-heading)',
                          borderRadius: 14,
                          padding: '0 16px',
                          minHeight: 44,
                          fontWeight: 600,
                          cursor: 'pointer',
                          fontSize: '0.84rem',
                        }}
                      >
                        Send Reply
                      </button>
                      <button type="submit" className="btn-saffron card-lift" style={{ borderRadius: 14, minHeight: 44 }}>
                        <Send size={15} /> Send & Resolve
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="reveal-scale" style={{ background: 'rgba(21,128,61,0.1)', color: '#15803D', padding: 14, borderRadius: 16, textAlign: 'center', fontSize: '0.9rem', fontWeight: 600 }}>
                    <CheckCircle2 size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Issue resolved by Specialist
                  </div>
                )}
              </div>
            ) : (
              <div className="card reveal-scale" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                Select a ticket from the Support Queue to inspect context and reply.
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default AdminDashboard;
