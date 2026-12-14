import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { useI18n } from '../i18n/context'
import { Dropdown } from './Dropdown'

const variants = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'bg-hover text-fg hover:bg-active',
  ghost: 'text-muted hover:bg-field hover:text-fg',
  danger: 'bg-danger/10 text-danger hover:bg-danger/20',
}

const sizes = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-[13px]',
  lg: 'h-12 px-5 text-[15px]',
}

interface ButtonStyle {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

const buttonClass = ({ variant = 'primary', size = 'md' }: ButtonStyle, className = '') =>
  `inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40 ${sizes[size]} ${variants[variant]} ${className}`

export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ButtonStyle & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />
}

export function ButtonLink({ variant, size, className, ...props }: ButtonStyle & LinkProps) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-xl border border-line bg-card p-5 ${className}`}>{children}</section>
}

const fieldClass =
  'h-11 rounded-lg border border-transparent bg-field px-3 text-fg outline-none transition-colors placeholder:text-subtle hover:bg-hover focus:border-ring'

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${fieldClass} ${className}`} {...props} />
}

export function CheckIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  )
}

interface SelectOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
}

interface SelectProps<T extends string> {
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
  className?: string
  panelClassName?: string
  align?: 'left' | 'right'
  variant?: 'field' | 'pill'
  ariaLabel?: string
  disabled?: boolean
}

const selectTriggerBase =
  'flex min-w-0 items-center gap-2 whitespace-nowrap text-left text-fg outline-none transition-colors disabled:pointer-events-none disabled:opacity-40'

const selectTriggerVariants = {
  field: 'rounded-lg border border-transparent bg-field px-3 hover:bg-hover focus-visible:border-ring',
  pill: 'rounded-full bg-hover py-1.5 pr-2 pl-2 text-[13px] hover:bg-active',
}

export function Select<T extends string>({
  value,
  options,
  onChange,
  className = '',
  panelClassName = 'w-max min-w-full',
  align = 'left',
  variant = 'field',
  ariaLabel,
  disabled,
}: SelectProps<T>) {
  const selected = options.find((option) => option.value === value)

  return (
    <Dropdown
      align={align}
      className={panelClassName}
      trigger={(open) => (
        <button
          type="button"
          className={`${selectTriggerBase} ${selectTriggerVariants[variant]} ${className}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled}
        >
          {selected?.icon}
          <span className="min-w-0 flex-1 truncate">{selected?.label}</span>
          <svg
            viewBox="0 0 24 24"
            className={`size-3.5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}
    >
      {(close) => (
        <div role="listbox" className="flex flex-col">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value)
                close()
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                option.value === value ? 'bg-hover text-fg' : 'text-muted hover:bg-hover hover:text-fg'
              }`}
            >
              {option.icon}
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {option.value === value && <CheckIcon className="size-4 shrink-0 text-primary" />}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  )
}

export function Textarea(props: InputHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${fieldClass} h-24 resize-none py-2.5`} {...props} />
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-[13px] text-muted">
        {label}
        {hint && <span className="text-subtle">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p className="rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger">{children}</p> : null
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[13px] text-muted">{label}</span>
      <span className="text-xl font-normal tracking-tight">{value}</span>
      {sub && <span className="text-xs text-subtle">{sub}</span>}
    </div>
  )
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 text-[13px]">
      <span className="text-muted">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-light tracking-tight md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-field p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`h-7 rounded-md px-3 text-[13px] transition-colors ${
            option.value === value ? 'bg-hover text-fg' : 'text-muted hover:text-fg'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-16 text-center text-[13px] text-subtle">{children}</div>
}

export function Pagination({
  page,
  limit,
  total,
  onChange,
}: {
  page: number
  limit: number
  total: number
  onChange: (page: number) => void
}) {
  const { t } = useI18n()
  const pages = Math.ceil(total / limit)
  if (pages <= 1) return null
  return (
    <div className="flex items-center justify-end gap-2 pt-4 text-[13px] text-muted">
      <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t.common.previous}
      </Button>
      <span>
        {page} / {pages}
      </span>
      <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t.common.next}
      </Button>
    </div>
  )
}
