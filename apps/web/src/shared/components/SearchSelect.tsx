import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiCheck, FiChevronDown, FiSearch } from 'react-icons/fi';

type Choice = { value: string; label: string; group?: string; keywords?: string };
type SearchSelectProps = {
  label: string;
  value?: string;
  options: readonly (Choice | string)[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
};

function asChoice(option: Choice | string): Choice {
  if (typeof option !== 'string') return option;
  const label =
    option === 'FOLLOW_UP'
      ? 'Follow-up'
      : option === 'UPI'
        ? option
        : option.charAt(0) + option.slice(1).toLowerCase().replaceAll('_', ' ');
  return { value: option, label };
}

export function SearchSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  required,
  placeholder = 'Select ' + label.toLowerCase(),
  className = 'mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3',
}: SearchSelectProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const choices = options.map(asChoice);
  const selected = choices.find((option) => option.value === value);
  const term = query.trim().toLowerCase().replace(/[-_ ]/g, '');
  const filtered = term
    ? choices.filter((item) =>
        [item.label, item.group, item.keywords].some((text) =>
          text?.toLowerCase().replace(/[-_ ]/g, '').includes(term),
        ),
      )
    : choices;
  const active = Math.min(highlight, filtered.length - 1);

  const show = (text = '') => {
    setQuery(text);
    setHighlight(
      text
        ? 0
        : Math.max(
            0,
            choices.findIndex((option) => option.value === value),
          ),
    );
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const choose = (option: Choice) => {
    close();
    onChange(option.value);
  };

  // Render outside scrolling forms. Reposition when the mobile keyboard changes the visible area.
  useLayoutEffect(() => {
    const button = trigger.current;
    const panel = popup.current;
    if (!open || !button || !panel) return;
    const viewport = window.visualViewport;
    const position = () => {
      const rect = button.getBoundingClientRect();
      const top = (viewport?.offsetTop ?? 0) + 8;
      const bottom = top + (viewport?.height ?? window.innerHeight) - 16;
      const left = (viewport?.offsetLeft ?? 0) + 8;
      const right = left + (viewport?.width ?? window.innerWidth) - 16;
      const width = Math.min(Math.max(240, rect.width), right - left);
      const above = rect.top - top - 6;
      const below = bottom - rect.bottom - 6;
      const flip = below < 260 && above > below;
      const space = rect.bottom < top || rect.top > bottom ? 0 : flip ? above : below;
      const height = Math.min(320, space < 170 ? bottom - top : space);
      panel.style.width = width + 'px';
      panel.style.left = Math.min(Math.max(left, rect.left), right - width) + 'px';
      panel.style.maxHeight = height + 'px';
      panel.style.top =
        (space < 170 ? top : flip ? rect.top - panel.offsetHeight - 6 : rect.bottom + 6) + 'px';
    };
    const outside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !panel.contains(event.target) &&
        !button.contains(event.target)
      )
        setOpen(false);
    };
    position();
    search.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open) document.getElementById(id + '-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, id, query]);

  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-label={label + ': ' + (selected?.label || placeholder)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        className={
          'search-select min-h-11 min-w-0 items-center justify-between gap-2 text-left text-sm font-medium transition-colors hover:border-brand-400 aria-expanded:border-brand-600 aria-expanded:ring-2 aria-expanded:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-500 ' +
          className
        }
        onClick={() => (open ? close() : show())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            show();
          } else if (
            event.key.length === 1 &&
            event.key !== ' ' &&
            !event.ctrlKey &&
            !event.altKey &&
            !event.metaKey
          ) {
            event.preventDefault();
            show(event.key);
          }
        }}
      >
        <span className={'truncate ' + (!selected && placeholder ? 'text-slate-500' : '')}>
          {selected?.label || placeholder}
        </span>
        <FiChevronDown aria-hidden="true" className="size-4 shrink-0 text-slate-500" />
      </button>
      {open &&
        createPortal(
          <div
            ref={popup}
            className="fixed z-[100] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-sm text-slate-900 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-3 focus-within:border-brand-500 focus-within:bg-brand-50/40">
              <FiSearch aria-hidden="true" className="shrink-0 text-brand-700" />
              <input
                ref={search}
                role="combobox"
                aria-label={'Search ' + label}
                aria-expanded="true"
                aria-required={required}
                aria-autocomplete="list"
                aria-controls={id}
                aria-activedescendant={active >= 0 ? id + '-' + active : undefined}
                autoComplete="off"
                spellCheck={false}
                placeholder={'Search ' + label.toLowerCase()}
                className="search-select-query h-12 min-w-0 flex-1 text-base font-normal sm:text-sm"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setHighlight(0);
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === 'Tab') {
                    close();
                    return;
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    close();
                  }
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    const option = filtered[active];
                    if (option) choose(option);
                  }
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setHighlight(
                      Math.max(
                        0,
                        Math.min(
                          filtered.length - 1,
                          active + (event.key === 'ArrowDown' ? 1 : -1),
                        ),
                      ),
                    );
                  }
                }}
              />
            </div>
            <div
              id={id}
              role="listbox"
              aria-label={label}
              className="min-h-0 overflow-y-auto overscroll-contain p-1"
            >
              {filtered.map((option, index) => (
                <div key={option.value} role="presentation">
                  {option.group && filtered[index - 1]?.group !== option.group && (
                    <div className="px-3 pt-3 pb-1 text-xs font-semibold text-slate-500">
                      {option.group}
                    </div>
                  )}
                  <div
                    role="option"
                    aria-selected={option.value === value}
                    id={id + '-' + index}
                    className={
                      'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 wrap-anywhere aria-selected:font-semibold aria-selected:text-brand-800 ' +
                      (index === active ? 'bg-brand-50' : 'hover:bg-slate-50')
                    }
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(option)}
                  >
                    {option.label}
                    {option.value === value && (
                      <FiCheck className="shrink-0 text-brand-700" aria-hidden="true" />
                    )}
                  </div>
                </div>
              ))}
              {!filtered.length && (
                <p role="status" className="px-3 py-4 text-center text-slate-500">
                  {term ? 'No matches found' : 'No options available'}
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
