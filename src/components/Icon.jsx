// 内联 SVG 图标集（不依赖任何图标库，不引入字体文件）
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }

const PATHS = {
  search: <><circle cx="7.5" cy="7.5" r="5" {...P} /><path d="M11.2 11.2 15 15" {...P} /></>,
  menu: <><path d="M3 5h14M3 10h14M3 15h14" {...P} /></>,
  sidebar: <><rect x="2.5" y="3.5" width="15" height="13" rx="2" {...P} /><path d="M7 3.5v13" {...P} /></>,
  sun: <><circle cx="10" cy="10" r="3.4" {...P} /><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" {...P} /></>,
  moon: <path d="M15.5 11.6A6 6 0 0 1 8.4 4.5a6 6 0 1 0 7.1 7.1Z" {...P} />,
  layers: <><path d="M10 2.8 2.8 6.6 10 10.4l7.2-3.8L10 2.8Z" {...P} /><path d="M2.8 10 10 13.8 17.2 10M2.8 13.4 10 17.2l7.2-3.8" {...P} /></>,
  target: <><circle cx="10" cy="10" r="7" {...P} /><circle cx="10" cy="10" r="3.6" {...P} /><circle cx="10" cy="10" r="0.8" fill="currentColor" /></>,
  compass: <><circle cx="10" cy="10" r="7.2" {...P} /><path d="M12.9 7.1 11.2 11.2 7.1 12.9 8.8 8.8 12.9 7.1Z" {...P} /></>,
  book: <><path d="M3.5 4.2c1.9-.9 4-.9 6.5 0v12c-2.5-.9-4.6-.9-6.5 0v-12Z" {...P} /><path d="M16.5 4.2c-1.9-.9-4-.9-6.5 0v12c2.5-.9 4.6-.9 6.5 0v-12Z" {...P} /></>,
  graph: <><circle cx="5" cy="5.5" r="2" {...P} /><circle cx="15" cy="5.5" r="2" {...P} /><circle cx="10" cy="15" r="2" {...P} /><path d="M6.6 6.9 8.8 13.4M13.4 6.9 11.2 13.4M7 5.5h6" {...P} /></>,
  cards: <><rect x="2.8" y="5" width="11" height="11" rx="2" {...P} /><path d="M6.2 3h9a2 2 0 0 1 2 2v9" {...P} /><path d="M6 9.5h4.6M6 12h3" {...P} /></>,
  calc: <><rect x="4" y="2.8" width="12" height="14.4" rx="2" {...P} /><path d="M6.6 6h6.8M7 9.6h.01M10 9.6h.01M13 9.6h.01M7 12.6h.01M10 12.6h.01M13 12.6h.01M7 15.2h6" {...P} /></>,
  user: <><circle cx="10" cy="7" r="3.2" {...P} /><path d="M3.8 16.5c1-3 3.3-4.4 6.2-4.4s5.2 1.4 6.2 4.4" {...P} /></>,
  settings: <><circle cx="10" cy="10" r="2.6" {...P} /><path d="M10 2.6v2M10 15.4v2M2.6 10h2M15.4 10h2M4.8 4.8l1.4 1.4M13.8 13.8l1.4 1.4M4.8 15.2l1.4-1.4M13.8 6.2l1.4-1.4" {...P} /></>,
  star: <path d="M10 2.8l2.2 4.5 4.9.7-3.6 3.4.9 4.9L10 14l-4.4 2.3.9-4.9L2.9 8l4.9-.7L10 2.8Z" {...P} />,
  starFill: <path d="M10 2.8l2.2 4.5 4.9.7-3.6 3.4.9 4.9L10 14l-4.4 2.3.9-4.9L2.9 8l4.9-.7L10 2.8Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />,
  check: <path d="M4 10.5l4 4 8-9" {...P} />,
  checkCircle: <><circle cx="10" cy="10" r="7.2" {...P} /><path d="M6.6 10.2l2.4 2.4 4.4-4.8" {...P} /></>,
  note: <><path d="M4 3.5h9l3 3v10H4v-13Z" {...P} /><path d="M7 8h6M7 11h6M7 14h3.5" {...P} /></>,
  quote: <><path d="M6.5 13.5c-1.4 0-2.3-1-2.3-2.4 0-1.6 1.2-2.9 2.9-3.1M13.5 13.5c-1.4 0-2.3-1-2.3-2.4 0-1.6 1.2-2.9 2.9-3.1" {...P} /><path d="M4.2 13.5v3h2.6v-3M11.2 13.5v3h2.6v-3" {...P} /></>,
  arrowLeft: <path d="M12 4.5 6.5 10l5.5 5.5" {...P} />,
  arrowRight: <path d="M8 4.5 13.5 10 8 15.5" {...P} />,
  chevRight: <path d="M7.5 5 12.5 10l-5 5" {...P} />,
  chevDown: <path d="M5 7.5 10 12.5l5-5" {...P} />,
  close: <path d="M5 5l10 10M15 5 5 15" {...P} />,
  info: <><circle cx="10" cy="10" r="7.2" {...P} /><path d="M10 9v4.6M10 6.4h.01" {...P} /></>,
  warn: <><path d="M10 3.2 17.4 16H2.6L10 3.2Z" {...P} /><path d="M10 8v3.6M10 13.8h.01" {...P} /></>,
  formula: <><path d="M5 5h10M5 15h10M12.5 5 7.5 15" {...P} /></>,
  clock: <><circle cx="10" cy="10" r="7.2" {...P} /><path d="M10 6v4.2l2.8 1.6" {...P} /></>,
  refresh: <><path d="M16 10a6 6 0 1 1-1.8-4.3" {...P} /><path d="M16.2 3.4v3.2H13" {...P} /></>,
  download: <><path d="M10 3.5v9M6.2 9.2 10 13l3.8-3.8M4 16.2h12" {...P} /></>,
  upload: <><path d="M10 12.5v-9M6.2 6.8 10 3l3.8 3.8M4 16.2h12" {...P} /></>,
  trash: <><path d="M4 6h12M8 6V4.2h4V6M6 6l.7 10h6.6L14 6" {...P} /></>,
  home: <><path d="M3.5 9.2 10 3.6l6.5 5.6V16H3.5V9.2Z" {...P} /><path d="M8 16v-4.6h4V16" {...P} /></>,
  link: <><path d="M8.4 11.6a3 3 0 0 0 4.2 0l2.4-2.4a3 3 0 0 0-4.2-4.2l-1 1" {...P} /><path d="M11.6 8.4a3 3 0 0 0-4.2 0L5 10.8a3 3 0 0 0 4.2 4.2l1-1" {...P} /></>,
  eye: <><path d="M2.4 10S5 4.8 10 4.8 17.6 10 17.6 10 15 15.2 10 15.2 2.4 10 2.4 10Z" {...P} /><circle cx="10" cy="10" r="2.4" {...P} /></>,
  filter: <path d="M3.5 5h13l-5 6v4.6l-3 1.4V11l-5-6Z" {...P} />,
  grid: <><rect x="3" y="3" width="6" height="6" rx="1.4" {...P} /><rect x="11" y="3" width="6" height="6" rx="1.4" {...P} /><rect x="3" y="11" width="6" height="6" rx="1.4" {...P} /><rect x="11" y="11" width="6" height="6" rx="1.4" {...P} /></>,
  list: <path d="M6.5 5.5h10M6.5 10h10M6.5 14.5h10M3.4 5.5h.01M3.4 10h.01M3.4 14.5h.01" {...P} />,
  sync: <><path d="M3.6 9.4a6.4 6.4 0 0 1 11.6-2.6M16.4 10.6a6.4 6.4 0 0 1-11.6 2.6" {...P} /><path d="M15.4 3.2v3.6h-3.6M4.6 16.8v-3.6h3.6" {...P} /></>,
  play: <path d="M6.5 4.2 15.5 10l-9 5.8V4.2Z" {...P} />,
  x: <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" {...P} />,
  tag: <><path d="M3.4 9.6V3.6h6l7 7-6 6-7-7Z" {...P} /><circle cx="7" cy="7" r="1.1" {...P} /></>,
  flask: <><path d="M8 3.2h4M8.6 3.2v4.2L4.4 15a1.6 1.6 0 0 0 1.4 2.4h8.4a1.6 1.6 0 0 0 1.4-2.4l-4.2-7.6V3.2" {...P} /><path d="M6.2 12.4h7.6" {...P} /></>,
}

export default function Icon({ name, size, className = '', style }) {
  const body = PATHS[name]
  if (!body) return null
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      style={size ? { width: size, height: size, ...style } : style}
      aria-hidden="true"
      focusable="false"
    >
      {body}
    </svg>
  )
}
