import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/**
 * Generates a real scannable UPI QR code SVG/DataURL for any `upi://pay?...` intent URI.
 */
export const UpiQrCode = ({ value, size = 176, amount = 0 }) => {
  const [dataUrl, setDataUrl] = useState('');
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return undefined;
    }

    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setQrError(false);
        }
      })
      .catch(() => {
        if (active) {
          setDataUrl('');
          setQrError(true);
        }
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div
      style={{
        background: '#FFFFFF',
        borderRadius: 16,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 8px 24px rgba(0,0,0,0.16)',
        border: '1px solid #E2E8F0',
        boxSizing: 'border-box',
      }}
    >
      {dataUrl && !qrError ? (
        <img
          src={dataUrl}
          alt={`YouPI QR Code for ₹${amount}`}
          width={size}
          height={size}
          style={{ display: 'block', borderRadius: 8 }}
        />
      ) : (
        <div
          style={{
            width: size,
            height: size,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.78rem',
            color: '#64748B',
            fontWeight: 700,
            textAlign: 'center',
            padding: 12,
          }}
        >
          {qrError ? 'Unable to render QR. Use UPI ID below.' : 'Generating YouPI QR...'}
        </div>
      )}

      <div
        style={{
          fontSize: '0.7rem',
          fontFamily: 'monospace',
          fontWeight: 800,
          color: '#0F172A',
          marginTop: 8,
          background: '#F1F5F9',
          padding: '3px 10px',
          borderRadius: 6,
        }}
      >
        ₹{amount} via YouPI Escrow
      </div>
    </div>
  );
};

export default UpiQrCode;
