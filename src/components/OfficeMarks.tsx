export function InboxMark() {
  return <svg className="office-inbox-mark" width="166" height="98" viewBox="0 0 186 110" fill="none" aria-hidden="true">
    <path d="M37 56 135 33l28 32-92 34Z" fill="currentColor" opacity=".28" />
    <g strokeLinejoin="round">
      <path d="M39 42 105 27l18 9 24-6 12 37-84 29-36-24Z" stroke="#161618" strokeWidth="2" fill="#a24b33" />
      <path d="M39 42 124 24l35 28-84 24Z" fill="#dc6948" />
      <path d="M48 48 119 20l30 39-66 20Z" fill="#d6d8c8" stroke="#191a1b" strokeWidth="1.8" />
      <path d="m54 35 75-22 16 43-66 21Z" fill="#f4eee3" stroke="#191a1b" strokeWidth="1.8" />
      <path d="m61 38 53-16m-48 20 34-10m-29 14 25-7" stroke="#aea99f" strokeWidth="1.65" />
      <path d="M39 42 75 66v30L39 72Z" fill="#b64e35" />
      <path d="m75 66 17-5c3 6.5 7 7 14 5l19-5c5-1.6 7-4 7.2-11l26.8-8V67L75 96Z" fill="#ed7854" />
      <path d="M39 42 75 66l17-5c3 6.5 7 7 14 5l19-5c5-1.6 7-4 7.2-11l26.8-8" stroke="#ffa988" strokeWidth="1.8" />
      <path d="m98 76 21-7v6l-21 7Z" fill="#f7d8bd" />
      <path d="M48 55 65 66m-17-6 17 11m-17-6 12 8" stroke="#833929" strokeWidth="1.8" />
      <path d="M38 30 27 24m20-2-5-10m-12 30-11-1" stroke="#e48161" strokeLinecap="round" strokeWidth="2.2" />
    </g>
  </svg>;
}

export function ProjectMark({ name }: { name: string }) {
  return <svg className="office-project-mark" width="21" height="21" viewBox="0 0 24 24" data-brand={name} aria-hidden="true">
    {name === '트윌룸' ? <path fill="currentColor" d="M1 4h6l4 11-3.5 6Zm8 0h5.7l3.6 10.5-3.1 6.5Zm7.9 0H23l-3.2 7.5Z" />
      : name === '덱코' ? <path fill="currentColor" d="M4 3h7.5a9 9 0 0 1 0 18H4v-6h7.5a3 3 0 0 0 0-6H4Zm0 8h5v2H4Z" />
      : name === '덱코랜드' ? <path fill="currentColor" fillRule="evenodd" d="M3 8C5 5 8 4 12 4s7 1 9 4l1 6c1 4-1 6-4 6H6c-3 0-5-2-4-6Zm6.5 4a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0Zm8 0a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0ZM4 8l-2-5 7 2m11 3 2-5-7 2" />
      : <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />}
  </svg>;
}
export function ClaudeMark() {
  return <svg className="office-claude-mark" width="22" height="22" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
    {Array.from({ length: 12 }, (_, index) => <path key={index} transform={`rotate(${30 * index} 16 16)`} d="M14.7 16 13.9 2.6 15.2 1h2.3l.2 15Z" />)}
  </svg>;
}
