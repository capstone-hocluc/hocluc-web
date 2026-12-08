type CreditIconProps = {
  /** Width and height in px. */
  size?: number;
  className?: string;
  /** Read out by screen readers; leave empty when a number next to the icon already says it. */
  title?: string;
};

/**
 * The credit unit, a Star: a gold star-shaped token with the Hocluc mark struck in pale gold (public/sao-coin.svg).
 * The mobile app ships the same file, so both draw one star.
 */
export function CreditIcon({ size = 20, className, title }: CreditIconProps) {
  return (
    <img
      src="/sao-coin.svg"
      width={size}
      height={size}
      className={className}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      draggable={false}
    />
  );
}

/**
 * An amount of credits: the star followed by the number, for balances, prices and history rows. In the learner's
 * area the number is written in the star's gold; `tone="inherit"` keeps the colour of the text around it, for a
 * row whose colour already says something (a gain in green).
 */
export function CreditAmount({
  value,
  size = 16,
  className,
  signed = false,
  tone = 'credit',
}: {
  value: number;
  size?: number;
  className?: string;
  /** Show + for positive values (history rows). */
  signed?: boolean;
  tone?: 'credit' | 'inherit';
}) {
  const text = `${signed && value > 0 ? "+" : ""}${value.toLocaleString("vi-VN")}`;
  return (
    <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${className ?? ""}`}>
      <CreditIcon size={size} />
      <span className={tone === 'credit' ? 'credit-amount' : undefined}>{text}</span>
    </span>
  );
}
