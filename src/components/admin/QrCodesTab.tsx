import React from 'react';
import { QrCodesSection } from '../qr/QrCodesSection';

export const QrCodesTab: React.FC<{
  onNotify: (message: string, kind?: 'success' | 'error') => void;
}> = ({ onNotify }) => {
  return <QrCodesSection onNotify={onNotify} />;
};
