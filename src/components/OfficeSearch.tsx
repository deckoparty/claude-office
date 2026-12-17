import { useState } from 'react';
import type { Project } from '../types';
import { Popover } from './Popover';
import { ProjectMark } from './ProjectMark';
import { PlusIcon, SearchIcon } from './Icons';

interface Props {
  anchor: HTMLElement;
  projects: Project[];
  open: (id: string) => void;
  close: () => void;
  onNew: () => void;
}
export function OfficeSearch({ anchor, projects, open, close, onNew }: Props) {
  const [query, setQuery] = useState('');
  const term = query.trim().normalize('NFC').toLocaleLowerCase();
  const matches = projects.filter(p => p.name.normalize('NFC').toLocaleLowerCase().includes(term))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return <Popover anchor={anchor} onClose={close} minWidth={270} focusWithin>
    <div className="office-project-picker" aria-label="스페이스 검색">
      <label><SearchIcon /><input type="search" aria-label="스페이스 이름 검색" placeholder="스페이스 이름 검색" value={query}
        onChange={e => setQuery(e.target.value)} onKeyDown={e => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || !term || !matches[0]) return;
          e.preventDefault(); open(matches[0].id);
        }} /></label>
      {matches.map(p => <button type="button" key={p.id} onClick={() => open(p.id)}><ProjectMark space={p} />{p.name}</button>)}
      {!matches.length && <p role="status">{projects.length ? '일치하는 스페이스가 없어요.' : '아직 스페이스가 없어요.'}</p>}
      {!projects.length && <button type="button" onClick={onNew}><PlusIcon />새 스페이스</button>}
    </div>
  </Popover>;
}
