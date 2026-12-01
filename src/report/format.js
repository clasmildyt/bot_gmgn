function isNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatUsd(value) {
  if (!isNumber(value)) return "n/a";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

export function formatPrice(value) {
  if (!isNumber(value)) return "n/a";
  const abs = Math.abs(value);
  if (abs >= 1) return `$${value.toFixed(4)}`;
  if (abs >= 0.01) return `$${value.toFixed(6)}`;
  if (abs === 0) return "$0";
  return `$${value.toPrecision(6)}`;
}

export function formatInt(value) {
  if (!isNumber(value)) return "n/a";
  return Math.round(value).toLocaleString("en-US");
}

export function formatRate(value) {
  if (!isNumber(value)) return "n/a";
  return `${(value * 100).toFixed(2)}%`;
}

export function formatPercent(value) {
  if (!isNumber(value)) return "n/a";
  return `${value.toFixed(2)}%`;
}

export function formatAge(seconds) {
  if (!isNumber(seconds) || seconds < 0) return "n/a";
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return minutes ? `${hours}h${minutes}m` : `${hours}h`;
  }
  return `${Math.floor(seconds / 86400)}d`;
}

export function formatBool(value) {
  if (value === true) return "yes";
  if (value === false) return "no";
  return "n/a";
}

export function truncateMessage(text, maxLength = 4000) {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 3)}...`;
}

export function formatAlert(
  token,
  pool,
  {
    repeatCount = 0,
    showVisitingCount = true,
    interval = "5m",
    quote = "SOL",
    poolError = null,
    maxLength = 4000,
  } = {},
) {
  const gmgnUrl = `https://gmgn.ai/sol/token/${token.address}`;
  const quoteLabel = String(quote || "SOL").trim();
  const lines = [];

  const symbol = escapeHtml(token.symbol);
  const name = escapeHtml(token.name || "");

  const title = name && name !== symbol ? `<b>${symbol}</b> — ${name}` : `<b>${symbol}</b>`;
  const repeatTag = repeatCount > 0 ? ` <b>[REPEAT #${repeatCount}]</b>` : "";
  lines.push(`🚀 ${title}${repeatTag}`);
  lines.push("");

  lines.push(`📋 <b>CA:</b> <code>${escapeHtml(token.address)}</code>`);
  lines.push(`🔗 <b>GMGN:</b> <a href="${escapeHtml(gmgnUrl)}">buka di GMGN</a>`);

  if (pool) {
    lines.push(`💧 <b>Meteora:</b> <a href="${escapeHtml(pool.url)}">buka pool</a>`);
  } else if (poolError) {
    lines.push(`💧 <b>Meteora:</b> lookup failed (${escapeHtml(poolError)})`);
  } else {
    lines.push(`💧 <b>Meteora:</b> no eligible ${escapeHtml(quoteLabel)}/DLMM pool found`);
  }

  lines.push(`📊 <b>Score:</b> ${formatInt(token.score)}/100`);

  if (showVisitingCount) {
    lines.push(`👥 <b>Visiting:</b> ${formatInt(token.visitingCount)}   📈 <b>Volume ${interval}:</b> ${formatUsd(token.volume)}`);
  }

  lines.push(`💰 <b>Mcap:</b> ${formatUsd(token.marketCap)}   💧 <b>Liq:</b> ${formatUsd(token.liquidity)}   ⏱️ <b>Age:</b> ${formatAge(token.ageSec)}`);

  return truncateMessage(lines.join("\n"), maxLength);
}
