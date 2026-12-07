type IconProps = { className?: string };

// Brand icons are drawn inline (lucide no longer ships brand logos).
export function InstagramIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ThreadsIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M16.7 11.1c-.1 0-.2-.1-.3-.1-.2-2.9-1.8-4.6-4.5-4.6h-.1c-1.6 0-2.9.7-3.8 2l1.5 1c.6-.9 1.6-1.1 2.3-1.1 1 0 1.7.3 2.2.8.3.4.6 1 .7 1.7-.8-.1-1.6-.2-2.5-.1-2.6.1-4.2 1.6-4.1 3.7.1 1.1.6 2 1.5 2.6.8.5 1.8.8 2.8.7 1.4-.1 2.4-.6 3.2-1.5.6-.7 1-1.6 1.1-2.8.7.4 1.2.9 1.5 1.6.5 1.1.5 2.9-1 4.4-1.3 1.3-2.8 1.8-5.1 1.9-2.6 0-4.5-.8-5.8-2.5C6 17 5.4 14.9 5.4 12.2s.6-4.8 1.8-6.4C8.5 4.2 10.4 3.4 13 3.4s4.6.8 5.9 2.5c.6.8 1.1 1.8 1.4 3l1.8-.5c-.4-1.5-1-2.7-1.8-3.8C18.6 2.5 16.2 1.5 13 1.5 9.8 1.5 7.4 2.5 5.8 4.6 4.3 6.5 3.6 9.1 3.5 12.2c0 3.1.8 5.7 2.3 7.6 1.6 2 4 3.1 7.1 3.1 2.8 0 4.7-.8 6.3-2.4 2.1-2.1 2-4.7 1.3-6.3-.5-1.2-1.5-2.2-2.8-2.9l-1 .8Zm-4.6 4.6c-1.1.1-2.2-.4-2.3-1.4 0-.8.5-1.6 2.4-1.7h.6c.7 0 1.3.1 1.9.2-.2 2.4-1.3 2.8-2.6 2.9Z" />
    </svg>
  );
}

export function WhatsAppIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3 1 2.6 1.1 2.7.1.2 1.9 2.9 4.6 4.1 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" />
    </svg>
  );
}
