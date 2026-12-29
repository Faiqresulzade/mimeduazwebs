import type { ButtonHTMLAttributes, ReactNode } from 'react';
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from './buttonStyles';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      // WhatsApp düyməsi bunun üstünə düşəndə özü çəkilir (WhatsAppButton).
      data-keep-clear=""
      className={buttonClasses(variant, size, fullWidth, className)}
      {...rest}
    >
      {children}
    </button>
  );
}
