import { Link } from 'react-router-dom';

const VARIANTS = {
  primary: 'btn-primary',
  ghost: 'btn-ghost',
  ink: 'btn-ink',
  quiet: 'btn-quiet',
  danger: 'btn-danger',
};

export function Button({
  children,
  to,
  href,
  variant = 'primary',
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) {
  const classes = `btn ${VARIANTS[variant] || VARIANTS.primary} ${className}`;

  if (to && !disabled) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  if (href && !disabled) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} disabled={disabled || Boolean(to || href)} {...props}>
      {children}
    </button>
  );
}

export function IconButton({ label, children, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-soft border border-line bg-paper text-muted transition-colors hover:border-[#c9b9a6] hover:text-ink disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
