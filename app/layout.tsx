import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '노벨챗 관리',
  description: 'IP 프로젝트 진행 관리 시스템',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
