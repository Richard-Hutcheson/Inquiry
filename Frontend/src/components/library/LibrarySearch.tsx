import { Search, X } from "lucide-react";

export function LibrarySearch({ id, label, value, onChange }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div id={`${id}-field`} className="library-search flex items-center gap-2">
      <Search className="library-search__icon shrink-0" size={15} aria-hidden="true" />
      <input id={id} className="library-search__input min-w-0 flex-1" type="search" value={value}
        placeholder={label} aria-label={label} onChange={(event) => onChange(event.currentTarget.value)} />
      {value && <button id={`${id}-clear`} className="library-search__clear library-icon-button" type="button"
        aria-label={`Clear ${label.toLowerCase()}`} onClick={(event) => {
          onChange("");
          event.currentTarget.parentElement?.querySelector("input")?.focus();
        }}><X size={14} /></button>}
    </div>
  );
}
