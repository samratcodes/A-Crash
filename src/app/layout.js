import './game.css';

export const metadata = {
  title: 'The Crash',
  description: 'A procedural 3D island: explore freely in Open World or survive the story in Story mode.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0b1410',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
