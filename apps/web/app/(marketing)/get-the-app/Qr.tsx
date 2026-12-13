'use client';
import { QRCodeSVG } from 'qrcode.react';

export function Qr({ value }: { value: string }) {
  return <QRCodeSVG value={value} size={150} marginSize={0} bgColor="#ffffff" fgColor="#0a1327" />;
}
