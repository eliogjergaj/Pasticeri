// Small helpers available in every EJS view (see server.js)
const STATUS = {
  new:         { label: 'E re',          color: '#d9480f' },
  confirmed:   { label: 'Konfirmuar',    color: '#1c7ed6' },
  in_progress: { label: 'Në përgatitje', color: '#7048e8' },
  ready:       { label: 'Gati',          color: '#2b8a3e' },
  completed:   { label: 'Përfunduar',    color: '#495057' },
  cancelled:   { label: 'Anuluar',       color: '#c92a2a' },
};

function lek(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('de-DE')} L`;
}

function fmtDate(d) {
  if (!d) return '';
  const date = typeof d === 'string' ? new Date(`${d.slice(0, 10)}T12:00:00`) : d;
  return date.toLocaleDateString('sq-AL', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function fmtDateTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleString('sq-AL', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'Europe/Tirane',
  });
}

// Today's date in Albania as YYYY-MM-DD
function todayISO(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tirane' }).format(d);
}

module.exports = { STATUS, lek, fmtDate, fmtDateTime, todayISO };
