import React from 'react';

// 24x24 stroke icons (one family, round caps)
const P = {
  home: 'M12 2.5 21.5 12 12 21.5 2.5 12zM8.5 8.5 12 12l3.5-3.5M12 12v4.5',
  reels: 'M7 3.5h10l4.5 8.5-4.5 8.5H7L2.5 12zM10 8.5v7l5.5-3.5z',
  plus: 'M12 5v14M5 12h14',
  chat: 'M3 4h13l2.5 2.5V14H9l-4 3.5V14H3zM21.5 10v8H19v3l-4-3h-4',
  user: 'M12 2.5l4 2.3v4.6l-4 2.3-4-2.3V4.8zM3.5 21l3-6h11l3 6',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.7h-15zM10 20.5a2.1 2.1 0 0 0 4 0',
  send: 'M3 20 21 3l-5 18-4-7.5zM12 13.5 21 3M3 9h5M2 13h4',
  search: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4.5 4.5',
  menu: 'M4 8h16M4 16h10',
  clip: 'M21.4 11.6l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11v1a7 7 0 0 1-14 0v-1M12 19v3',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
  video: 'M23 7l-7 5 7 5V7zM3 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  heart: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
  bookmark: 'M7 3h10l4 6-9 12L3 9zM3 9h18',
  comment: 'M6 4h12l3 3v7l-3 3h-7l-5 4v-4l-3-3V7zM8 10.5h8',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  volume: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7',
  mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  palette: 'M12 2.5 21.5 12 12 21.5 2.5 12zM12 2.5v19',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  lock: 'M5 11h14v9H5zM8 11V7a4 4 0 0 1 8 0v4',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8',
  pause: 'M9 5v14M15 5v14',
  logout: 'M10 4H4v16h6M9 12h12M17 8l4 4-4 4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 16l-5-5-8 8',
  stop: 'M7 7h10v10H7z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
  phoneOff: 'M10.7 13.3a16 16 0 0 0 2.7 2.1l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3M3 3l18 18',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
};

export default function Icon({ name, size = 20, fill = false, className = '', style }) {
  return (
    <svg className={'ic ' + className} style={{ width: size, height: size, ...style }} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || P.more} />
    </svg>
  );
}
