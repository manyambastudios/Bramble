/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Crisp SVG QR Code Renderer for Parent-Child Device Pairing
 */

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 148, className = '' }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: size * 2,
      color: {
        dark: '#132E22',
        light: '#FAF8F2',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-[12px] bg-[#FAF8F2] border border-[#DCDDD3] flex items-center justify-center text-[11px] font-mono text-[#536B5E] ${className}`}
      >
        QR Ready
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt="Bramble Child pairing QR code"
      className={`rounded-[12px] border border-[#DCDDD3] bg-[#FAF8F2] block ${className}`}
    />
  );
};
