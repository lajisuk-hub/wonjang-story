import './globals.css';
import InAppGuard from './InAppGuard';
export const metadata = { title: '원장이 담백하게 전하는 내년 다짐', description: '내 이야기를 적으면 펜으로 그린 릴스와 본문글이 만들어져요' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }) {
  return (<html lang="ko"><body><InAppGuard />{children}</body></html>);
}
