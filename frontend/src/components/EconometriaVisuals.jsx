import React, { useState } from 'react';

export function MetricTooltip({ label, what, how, refText, align = 'left' }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        cursor: 'help',
        borderBottom: '1px dashed var(--text-muted)',
        paddingBottom: '1px'
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen((v) => !v)}
      tabIndex={0}
      role="button"
      aria-label={`Explicação de ${label}`}
    >
      <span>{label}</span>
      <span
        className="font-mono"
        style={{
          fontSize: '0.62rem',
          width: '14px',
          height: '14px',
          borderRadius: '50%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--surface-raised)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--accent)',
          fontWeight: 700
        }}
      >
        ?
      </span>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            ...(align === 'right' ? { right: 0 } : { left: 0 }),
            width: '250px',
            zIndex: 120,
            backgroundColor: '#0F141A',
            color: '#F1F5F9',
            border: '1px solid var(--border-strong)',
            borderRadius: '6px',
            padding: '10px 12px',
            textAlign: 'left',
            fontWeight: 400,
            textTransform: 'none',
            letterSpacing: 'normal',
            lineHeight: 1.45,
            fontSize: '0.74rem',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
            pointerEvents: 'none'
          }}
        >
          <div style={{ fontWeight: 700, color: '#22C55E', marginBottom: '4px', fontSize: '0.76rem' }}>{label}</div>
          <div style={{ marginBottom: '4px' }}><strong style={{ color: '#CBD5E1' }}>O que é:</strong> {what}</div>
          <div style={{ marginBottom: refText ? '4px' : 0 }}><strong style={{ color: '#CBD5E1' }}>Como ler:</strong> {how}</div>
          {refText && (
            <div style={{ color: '#94A3B8', fontSize: '0.7rem', borderTop: '1px solid #252F3D', paddingTop: '4px', marginTop: '4px' }}>
              Ref.: {refText}
            </div>
          )}
        </div>
      )}
    </span>
  );
}

export function ScoreBar({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const color = pct >= 80 ? 'var(--positive)' : pct >= 60 ? 'var(--accent)' : 'var(--negative)';
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
      <div style={{ width: '54px', height: '6px', borderRadius: '999px', backgroundColor: 'var(--surface-raised)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: '999px' }} />
      </div>
      <span className="font-mono" style={{ fontWeight: 800, color, minWidth: '34px', textAlign: 'right' }}>
        {pct.toFixed(1)}
      </span>
    </div>
  );
}

export function RapmDivergingBar({ value, maxAbs = 0.40 }) {
  const v = Number(value) || 0;
  const pct = Math.min(100, (Math.abs(v) / Math.max(maxAbs, 0.05)) * 100);
  const isPos = v >= 0;
  const color = isPos ? 'var(--positive)' : 'var(--negative)';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
      <div style={{ width: '76px', height: '8px', display: 'grid', gridTemplateColumns: '1fr 1px 1fr', alignItems: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', height: '6px', backgroundColor: 'var(--surface-raised)', borderRadius: '3px 0 0 3px', overflow: 'hidden' }}>
          {!isPos && <div style={{ width: `${pct}%`, height: '100%', backgroundColor: color }} />}
        </div>
        <div style={{ width: '1px', height: '10px', backgroundColor: 'var(--border-strong)' }} />
        <div style={{ display: 'flex', justifyContent: 'flex-start', height: '6px', backgroundColor: 'var(--surface-raised)', borderRadius: '0 3px 3px 0', overflow: 'hidden' }}>
          {isPos && <div style={{ width: `${pct}%`, height: '100%', backgroundColor: color }} />}
        </div>
      </div>
      <span className="font-mono" style={{ fontWeight: 800, color, minWidth: '52px', textAlign: 'right' }}>
        {isPos ? `+${v.toFixed(3)}` : v.toFixed(3)}
      </span>
    </div>
  );
}

export function ClubXptsScatterChart({ clubes = [] }) {
  const [hovered, setHovered] = useState(null);
  if (!clubes || clubes.length === 0) return null;

  const width = 680;
  const height = 270;
  const pad = { top: 22, right: 24, bottom: 36, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = clubes.flatMap((c) => [Number(c.xpts) || 0, Number(c.pontos) || 0]);
  const minVal = Math.max(0, Math.floor((Math.min(...allVals) - 4) / 5) * 5);
  const maxVal = Math.ceil((Math.max(...allVals) + 4) / 5) * 5;
  const span = Math.max(maxVal - minVal, 10);

  const sx = (v) => pad.left + ((v - minVal) / span) * plotW;
  const sy = (v) => pad.top + plotH - ((v - minVal) / span) * plotH;

  const ticks = [minVal, Math.round(minVal + span * 0.33), Math.round(minVal + span * 0.66), maxVal];

  return (
    <div style={{ position: 'relative', width: '100%', marginBottom: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
        <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
          Mapa Visual: <strong>xPTS (Eixo X)</strong> vs <strong>Pontos Reais (Eixo Y)</strong> — passe o mouse nos clubes
        </div>
        <div className="font-mono" style={{ display: 'flex', gap: '12px', fontSize: '0.7rem' }}>
          <span style={{ color: 'var(--positive)' }}>● Acima da linha = Eficiência / Sorte</span>
          <span style={{ color: 'var(--negative)' }}>● Abaixo da linha = Subvalorizado</span>
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto', backgroundColor: 'var(--surface-sidebar)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-control)', padding: '8px' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', maxHeight: '280px', display: 'block' }}>
          {/* Grid */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} y1={sy(t)} x2={width - pad.right} y2={sy(t)} stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <line x1={sx(t)} y1={pad.top} x2={sx(t)} y2={height - pad.bottom} stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <text x={pad.left - 8} y={sy(t) + 3} textAnchor="end" fill="var(--text-muted)" fontSize="10" fontFamily="JetBrains Mono, monospace">{t}</text>
              <text x={sx(t)} y={height - pad.bottom + 14} textAnchor="middle" fill="var(--text-muted)" fontSize="10" fontFamily="JetBrains Mono, monospace">{t}</text>
            </g>
          ))}

          {/* Semiplanos sombreados acima/abaixo da diagonal y = x */}
          <polygon
            points={`${sx(minVal)},${sy(minVal)} ${sx(minVal)},${sy(maxVal)} ${sx(maxVal)},${sy(maxVal)}`}
            fill="rgba(110, 178, 86, 0.06)"
          />
          <polygon
            points={`${sx(minVal)},${sy(minVal)} ${sx(maxVal)},${sy(minVal)} ${sx(maxVal)},${sy(maxVal)}`}
            fill="rgba(217, 138, 78, 0.06)"
          />

          {/* Diagonal y = x (alinhado ao esperado) */}
          <line x1={sx(minVal)} y1={sy(minVal)} x2={sx(maxVal)} y2={sy(maxVal)} stroke="var(--text-muted)" strokeWidth="1.2" strokeDasharray="5 4" />
          <text x={pad.left + 8} y={pad.top + 14} fill="#6EB256" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">ACIMA DO ESPERADO (+ΔxPTS)</text>
          <text x={width - pad.right - 8} y={height - pad.bottom - 8} textAnchor="end" fill="#D98A4E" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">SUBVALORIZADO (-ΔxPTS)</text>

          {/* Rótulos dos eixos */}
          <text x={pad.left + plotW / 2} y={height - 4} textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontWeight="700">Pontos Esperados (xPTS)</text>
          <text x={12} y={pad.top + plotH / 2} textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontWeight="700" transform={`rotate(-90 12 ${pad.top + plotH / 2})`}>Pontos Reais</text>

          {/* Crosshair dinâmico no clube em hover */}
          {hovered && (
            <g opacity="0.55">
              <line x1={sx(Number(hovered.xpts) || 0)} y1={pad.top} x2={sx(Number(hovered.xpts) || 0)} y2={height - pad.bottom} stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={pad.left} y1={sy(Number(hovered.pontos) || 0)} x2={width - pad.right} y2={sy(Number(hovered.pontos) || 0)} stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" />
            </g>
          )}

          {/* Pontos dos 20 clubes */}
          {clubes.map((c) => {
            const cx = sx(Number(c.xpts) || 0);
            const cy = sy(Number(c.pontos) || 0);
            const isOver = (Number(c.delta_xpts) || 0) >= 0;
            const isHov = hovered?.clube_id_canonico === c.clube_id_canonico;
            const fill = isOver ? '#6EB256' : '#D98A4E';
            return (
              <g
                key={c.clube_id_canonico}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHovered(c)}
                onMouseLeave={() => setHovered(null)}
              >
                {isHov && <circle cx={cx} cy={cy} r={11} fill={fill} fillOpacity="0.22" />}
                <circle cx={cx} cy={cy} r={isHov ? 7 : 5} fill={fill} stroke="#141310" strokeWidth="1.5" />
                <text x={cx + 8} y={cy + 3} fill={isHov ? 'var(--text-primary)' : 'var(--text-secondary)'} fontSize={isHov ? '10.5' : '9'} fontWeight={isHov ? '800' : '600'} fontFamily="JetBrains Mono, monospace">
                  {c.sigla || (c.nome || '').slice(0, 3).toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {hovered && (
        <div
          className="font-mono"
          style={{
            marginTop: '8px',
            padding: '10px 14px',
            borderRadius: 'var(--radius-control)',
            backgroundColor: 'var(--surface-raised)',
            border: '1px solid var(--border-strong)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            fontSize: '0.76rem'
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>#{hovered.rank_econometrico} {hovered.nome}</strong>
          <span>Pts: <strong>{hovered.pontos}</strong> | xPTS: <strong>{hovered.xpts.toFixed(1)}</strong> | Δ: <strong style={{ color: hovered.delta_xpts >= 0 ? 'var(--positive)' : 'var(--negative)' }}>{hovered.delta_xpts >= 0 ? `+${hovered.delta_xpts.toFixed(1)}` : hovered.delta_xpts.toFixed(1)}</strong></span>
          <span>Saldo xG: <strong>{hovered.saldo_xg >= 0 ? `+${hovered.saldo_xg.toFixed(1)}` : hovered.saldo_xg.toFixed(1)}</strong> | PPDA: <strong>{hovered.ppda.toFixed(2)}</strong></span>
        </div>
      )}
    </div>
  );
}

const _CORES_LINHAS = ['#6EB256', '#D98A4E', '#5DA9E9', '#E06D6D'];

export function EvolucaoTabelaChart({ clubes = [] }) {
  const [selecionados, setSelecionados] = useState([]);
  const [modo, setModo] = useState('pontos'); // 'pontos' | 'posicao'
  const [rodadaHover, setRodadaHover] = useState(null);

  const ativos = selecionados.length > 0
    ? clubes.filter((c) => selecionados.includes(c.clube_id_canonico))
    : clubes.slice(0, 4);

  if (!clubes || clubes.length === 0) return null;

  const toggleClube = (cid) => {
    setSelecionados((prev) => {
      const base = prev.length > 0 ? prev : clubes.slice(0, 4).map((x) => x.clube_id_canonico);
      if (base.includes(cid)) {
        return base.length > 1 ? base.filter((id) => id !== cid) : base;
      }
      return base.length >= 4 ? [...base.slice(1), cid] : [...base, cid];
    });
  };

  const maxJogos = Math.max(...ativos.map((c) => (c.serie || []).length), 1);
  const maxPts = Math.max(...ativos.flatMap((c) => (c.serie || []).map((s) => s.pontos)), 10);

  const width = 680;
  const height = 250;
  const pad = { top: 20, right: 48, bottom: 32, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const sx = (j) => pad.left + ((j - 1) / Math.max(maxJogos - 1, 1)) * plotW;
  const sy = (val) => {
    if (modo === 'posicao') {
      return pad.top + ((val - 1) / 19) * plotH;
    }
    return pad.top + plotH - (val / Math.max(maxPts, 1)) * plotH;
  };

  const yTicks = modo === 'posicao'
    ? [1, 4, 10, 17, 20]
    : [0, Math.round(maxPts * 0.33), Math.round(maxPts * 0.66), maxPts];

  const handleSvgMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const frac = Math.max(0, Math.min(1, (relX - pad.left) / Math.max(plotW, 1)));
    const jogoIdx = Math.max(1, Math.min(maxJogos, Math.round(1 + frac * (maxJogos - 1))));
    setRodadaHover(jogoIdx);
  };

  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Evolução na Série A 2026 (Jogo a Jogo)
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            Selecione até 4 clubes para comparar a trajetória de pontuação ou colocação.
          </div>
        </div>
        <div style={{ display: 'inline-flex', gap: '4px', padding: '3px', borderRadius: '6px', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
          {[
            { id: 'pontos', label: 'Pontos Acumulados' },
            { id: 'posicao', label: 'Colocação (1º–20º)' }
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setModo(m.id)}
              style={{
                padding: '5px 10px',
                borderRadius: '4px',
                border: 'none',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: modo === m.id ? 'var(--accent)' : 'transparent',
                color: modo === m.id ? 'var(--accent-foreground)' : 'var(--text-secondary)'
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
        {clubes.map((c) => {
          const idxAtivo = ativos.findIndex((a) => a.clube_id_canonico === c.clube_id_canonico);
          const cor = idxAtivo >= 0 ? _CORES_LINHAS[idxAtivo % _CORES_LINHAS.length] : null;
          return (
            <button
              key={c.clube_id_canonico}
              onClick={() => toggleClube(c.clube_id_canonico)}
              className="font-mono"
              style={{
                padding: '4px 9px',
                borderRadius: '4px',
                border: `1px solid ${cor || 'var(--border-subtle)'}`,
                backgroundColor: cor ? `${cor}22` : 'var(--surface-raised)',
                color: cor || 'var(--text-secondary)',
                fontSize: '0.7rem',
                fontWeight: cor ? 800 : 600,
                cursor: 'pointer'
              }}
            >
              {c.sigla || c.nome.slice(0, 3).toUpperCase()}
            </button>
          );
        })}
      </div>

      <div style={{ width: '100%', overflowX: 'auto', backgroundColor: 'var(--surface-sidebar)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-control)', padding: '8px' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', maxHeight: '260px', display: 'block', cursor: 'crosshair' }}
          onMouseMove={handleSvgMove}
          onMouseLeave={() => setRodadaHover(null)}
        >
          {/* Faixas semânticas G-4 e Z-4 no modo Colocação */}
          {modo === 'posicao' && (
            <g>
              <rect x={pad.left} y={sy(1)} width={plotW} height={sy(4) - sy(1)} fill="rgba(110, 178, 86, 0.10)" />
              <text x={pad.left + 6} y={sy(1) + 11} fill="#6EB256" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">G-4 LIBERTADORES</text>
              <rect x={pad.left} y={sy(17)} width={plotW} height={sy(20) - sy(17)} fill="rgba(224, 109, 109, 0.11)" />
              <text x={pad.left + 6} y={sy(20) - 4} fill="#E06D6D" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">Z-4 REBAIXAMENTO</text>
            </g>
          )}

          {yTicks.map((t) => (
            <g key={t}>
              <line x1={pad.left} y1={sy(t)} x2={width - pad.right} y2={sy(t)} stroke="var(--border-subtle)" strokeDasharray="3 3" />
              <text x={pad.left - 8} y={sy(t) + 3} textAnchor="end" fill="var(--text-muted)" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {modo === 'posicao' ? `${t}º` : t}
              </text>
            </g>
          ))}

          {rodadaHover && (
            <line x1={sx(rodadaHover)} y1={pad.top} x2={sx(rodadaHover)} y2={height - pad.bottom} stroke="var(--accent)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
          )}

          <text x={pad.left + plotW / 2} y={height - 4} textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontWeight="700">
            Jogos Catalogados na Série A 2026 (1 a {maxJogos}) — passe o mouse para inspecionar rodada
          </text>
          {ativos.map((clube, idx) => {
            const cor = _CORES_LINHAS[idx % _CORES_LINHAS.length];
            const serie = clube.serie || [];
            if (serie.length === 0) return null;
            const d = serie
              .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${sx(pt.jogo).toFixed(1)} ${sy(modo === 'posicao' ? (pt.posicao || 10) : pt.pontos).toFixed(1)}`)
              .join(' ');
            const ult = serie[serie.length - 1];
            const hovPt = rodadaHover ? serie.find((pt) => pt.jogo === rodadaHover) : null;
            const sigla = clube.sigla || clube.nome.slice(0, 3).toUpperCase();
            return (
              <g key={clube.clube_id_canonico}>
                <path d={d} fill="none" stroke={cor} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={sx(ult.jogo)} cy={sy(modo === 'posicao' ? (ult.posicao || 10) : ult.pontos)} r="3.8" fill={cor} stroke="#141310" strokeWidth="1.2" />
                <text
                  x={sx(ult.jogo) + 6}
                  y={sy(modo === 'posicao' ? (ult.posicao || 10) : ult.pontos) + 3}
                  fill={cor}
                  fontSize="9"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {sigla}
                </text>
                {hovPt && (
                  <circle
                    cx={sx(hovPt.jogo)}
                    cy={sy(modo === 'posicao' ? (hovPt.posicao || 10) : hovPt.pontos)}
                    r="5.2"
                    fill={cor}
                    stroke="#F1E8DE"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {rodadaHover && (
        <div
          className="font-mono"
          style={{
            marginTop: '8px',
            padding: '8px 12px',
            borderRadius: 'var(--radius-control)',
            backgroundColor: 'var(--surface-raised)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px',
            alignItems: 'center',
            fontSize: '0.74rem'
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>Jogo #{rodadaHover}</strong>
          {ativos.map((clube, idx) => {
            const cor = _CORES_LINHAS[idx % _CORES_LINHAS.length];
            const pt = (clube.serie || []).find((s) => s.jogo === rodadaHover);
            if (!pt) return null;
            return (
              <span key={clube.clube_id_canonico} style={{ color: 'var(--text-secondary)' }}>
                <strong style={{ color: cor }}>{clube.sigla || clube.nome.slice(0, 3).toUpperCase()}</strong>: {pt.pontos} pts ({pt.posicao}º)
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
