//Greek locale, 24h clock - el-GR's default short style is 12h ("2:30 μ.μ."), so the parts are spelled out
const dateTimeFormatter = new Intl.DateTimeFormat("el-GR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

//formats a backend DATETIME (ISO string) as e.g. "02/11/2026, 14:30"; missing dates show as a dash
export function formatDateTime(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date);
}

const dateFormatter = new Intl.DateTimeFormat("el-GR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

//the date part alone, e.g. "02/11/2026"; missing dates show as a dash
export function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}
