import { useState } from 'react';
import type { Project } from '../types';
import { Popover } from './Popover';
import { ProjectMark } from './OfficeMarks';
import { SearchIcon } from './Icons';

interface Props {
  anchor: HTMLElement;
  projects: Project[];
  open: (id: string) => void;
  close: () => void;
}
export function OfficeSearch({ anchor, projects, open, close }: Props) {
  const [query, setQuery] = useState('');
  const term = query.trim().normalize('NFC').toLocaleLowerCase();
  const matches = projects.filter(p => p.name.normalize('NFC').toLocaleLowerCase().includes(term))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return <Popover anchor={anchor} onClose={close} minWidth={270} focusWithin>
    <div className="office-project-picker" aria-label="프로젝트 검색">
      <label><SearchIcon /><input type="search" aria-label="프로젝트 이름 검색" placeholder="프로젝트 이름 검색" value={query}
        onChange={e => setQuery(e.target.value)} onKeyDown={e => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || !term || !matches[0]) return;
          e.preventDefault(); open(matches[0].id);
        }} /></label>
      {matches.map(p => <button type="button" key={p.id} onClick={() => open(p.id)}><ProjectMark name={p.name} />{p.name}</button>)}
      {!matches.length && <p>{term ? '일치하는 프로젝트가 없어요.' : '아직 등록한 프로젝트가 없어요.'}</p>}
    </div>
  </Popover>;
}
