import type { ButtonHTMLAttributes, ReactNode } from 'react'
type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; children: ReactNode }
export function IconButton({ label, active = false, children, className = '', ...props }: IconButtonProps) {
  return <button {...props} className={`icon-button ${active ? 'is-active' : ''} ${className}`} type={props.type ?? 'button'} aria-label={label} title={label}>{children}</button>
}
