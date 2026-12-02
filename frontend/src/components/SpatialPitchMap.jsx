import React, { useState, useMemo } from 'react';
import { Flame, Target, Compass, Layers, Info, Box, Eye, Grid } from 'lucide-react';
import SpatialPitch3D from './SpatialPitch3D';

/**
 * Gera uma imagem PNG dataURL de alta suavidade via Kernel Density Estimation (KDE) Gaussiano
 * com paleta térmica perceptual calibrada para gramado tático escuro.
 */
function gerarHeatmapKdeDataUrl(pontos) {
  if (typeof document === 'undefined' || !pontos || pontos.length === 0) return null;
  const W = 210;
  const H = 136;
  const density = new Float32Array(W * H);
  const sigma = 11.5;
  const twoSigmaSq = 2 * sigma * sigma;
  const radius = Math.ceil(sigma * 2.8);

  for (let p = 0; p < pontos.length; p++) {
    const pt = pontos[p];
    const xPct = Math.max(0, Math.min(100, Number(pt.x) || 0));
    const yPct = Math.max(0, Math.min(100, Number(pt.y) || 0));
    const cx = (xPct / 100) * (W - 1);
    const cy = (yPct / 100) * (H - 1);
    const weight = Math.max(0.2, Number(pt.peso || pt.weight || 1));

    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(W - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(H - 1, Math.ceil(cy + radius));

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOff = y * W;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dSq = dx * dx + dySq;
        if (dSq <= radius * radius) {
          density[rowOff + x] += weight * Math.exp(-dSq / twoSigmaSq);
        }
      }
    }
  }

  let maxVal = 0;
  for (let i = 0; i < density.length; i++) {
    if (density[i] > maxVal) maxVal = density[i];
  }
  if (maxVal <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(W, H);
  const data = imgData.data;

  // Stops RGB perceptuais: oliva-esmeralda -> âmbar -> laranja-terracota -> carmesim -> marfim quente
  const stops = [
    [0.06, 74, 158, 92, 0],
    [0.24, 110, 178, 86, 135],
    [0.48, 234, 179, 8, 195],
    [0.70, 234, 88, 12, 225],
    [0.88, 220, 38, 38, 240],
    [1.00, 254, 240, 138, 248],
  ];

  for (let i = 0; i < density.length; i++) {
    const raw = density[i] / maxVal;
    if (raw < 0.06) continue;
    const t = Math.pow(raw, 0.80);

    let r = 0, g = 0, b = 0, a = 0;
    for (let s = 0; s < stops.length - 1; s++) {
      const s0 = stops[s];
      const s1 = stops[s + 1];
      if (t >= s0[0] && t <= s1[0]) {
        const f = (t - s0[0]) / Math.max(0.0001, s1[0] - s0[0]);
        r = s0[1] + (s1[1] - s0[1]) * f;
        g = s0[2] + (s1[2] - s0[2]) * f;
        b = s0[3] + (s1[3] - s0[3]) * f;
        a = s0[4] + (s1[4] - s0[4]) * f;
        break;
      }
    }
    const o = i * 4;
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = b;
    data[o + 3] = a;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * SpatialPitchMap - Gramado Oficial FIFA (105x68m) com Heatmap KDE Real, Shotmap (xG) e Telemetria Tática
 * Conformidade com Padrões Editoriais FutStats 2026 (Temas Areia & Carvão, WCAG 2.2 AA)
 */
export default function SpatialPitchMap({
  shotmap = [],
  heatmap = [],
  posicao = 'Atacante',
  telemetria = {},
  resumo = {}
}) {
  const [modo, setModo] = useState('ambos'); // 'ambos' | 'shotmap' | 'heatmap'
  const [perspectiva, setPerspectiva] = useState('2d'); // '2d' | '3d'
  const [hoveredShot, setHoveredShot] = useState(null);
  const [mostrarCentroide, setMostrarCentroide] = useState(true);
  const [mostrarGradeTatica, setMostrarGradeTatica] = useState(false);

  // ============================================================================
  // 1. SANITIZAÇÃO DE ENTRADA
  // ============================================================================
  const chutesValidos = useMemo(() => {
    return Array.isArray(shotmap) ? shotmap.filter(s => s && s.x_origem != null) : [];
  }, [shotmap]);

  const calorValido = useMemo(() => {
    return Array.isArray(heatmap) ? heatmap.filter(h => h && h.x != null) : [];
  }, [heatmap]);

  // ============================================================================
  // 2. HEATMAP KDE CONTÍNUO EM CANVAS (ALTA RESOLUÇÃO)
  // ============================================================================
  const heatmapKdeUrl = useMemo(() => gerarHeatmapKdeDataUrl(calorValido), [calorValido]);

  // Estatísticas de chutes
  const statsMapa = useMemo(() => {
    const totalXg = chutesValidos.reduce((acc, s) => acc + (Number(s.xg) || 0), 0);
    const gols = chutesValidos.filter((s) => s.resultado === 'goal').length;
    return {
      totalChutes: chutesValidos.length,
      gols,
      totalXg: totalXg.toFixed(2),
      xgPorChute: chutesValidos.length > 0 ? (totalXg / chutesValidos.length).toFixed(2) : '0.00'
    };
  }, [chutesValidos]);

  // Telemetria com valores padrão inteligentes
  const telem = useMemo(() => {
    const defTercos = telemetria?.ocupacao_tercos || { defensivo_pct: 10, central_pct: 40, ofensivo_pct: 50 };
    const defCorredores = telemetria?.ocupacao_corredores || { flanco_esquerdo_pct: 25, zona_central_pct: 50, flanco_direito_pct: 25 };

    const cxMetros = telemetria?.centroide_x_metros != null ? Number(telemetria.centroide_x_metros) : 75.0;
    const cyMetros = telemetria?.centroide_y_metros != null ? Number(telemetria.centroide_y_metros) : 34.0;
    const cxPct = telemetria?.centroide_x_pct != null ? Number(telemetria.centroide_x_pct) : (cxMetros / 105) * 100;
    const cyPct = telemetria?.centroide_y_pct != null ? Number(telemetria.centroide_y_pct) : (cyMetros / 68) * 100;

    return {
      papel: telemetria?.papel_tatico || posicao || 'Atacante',
      altura: telemetria?.altura_bloco || 'Avançado',
      cxMetros,
      cyMetros,
      cxPct,
      cyPct,
      tercos: defTercos,
      corredores: defCorredores,
      fonte: telemetria?.fonte || 'Modelo Tático Baseado em Súmulas & Eventos Oficiais'
    };
  }, [telemetria, posicao]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
      {/* CABEÇALHO E SELETOR DE CAMADAS */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--accent)' }}>
              📍 Gramado FIFA (105×68m)
            </span>
            <span className="pill-neutral" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
              {telem.papel}
            </span>
          </div>
          <h4 className="font-editorial" style={{ margin: '2px 0 0 0', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Heatmap Tático & Zonas de Ação
          </h4>
        </div>

        {/* Botões de Alternância de Camada e Perspectiva */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Seletor de Perspectiva 2D / 3D */}
          <div
            style={{
              display: 'inline-flex',
              backgroundColor: 'var(--surface-sunken)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
              padding: '2px',
              gap: '2px'
            }}
          >
            <button
              type="button"
              onClick={() => setPerspectiva('2d')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                fontSize: '0.7rem',
                fontWeight: perspectiva === '2d' ? 700 : 500,
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: perspectiva === '2d' ? 'var(--surface-raised)' : 'transparent',
                color: perspectiva === '2d' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: perspectiva === '2d' ? 'var(--shadow-sm)' : 'none',
                transition: 'all 150ms ease'
              }}
            >
              <Eye size={12} color={perspectiva === '2d' ? 'var(--accent)' : 'currentColor'} />
              2D Plano
            </button>
            <button
              type="button"
              onClick={() => setPerspectiva('3d')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                fontSize: '0.7rem',
                fontWeight: perspectiva === '3d' ? 700 : 500,
                borderRadius: '4px',
                border: 'none',
                cursor: 'pointer',
                backgroundColor: perspectiva === '3d' ? 'var(--surface-raised)' : 'transparent',
                color: perspectiva === '3d' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: perspectiva === '3d' ? 'var(--shadow-sm)' : 'none',
                transition: 'all 150ms ease'
              }}
            >
              <Box size={12} color={perspectiva === '3d' ? 'var(--accent)' : 'currentColor'} />
              3D Isométrico
            </button>
          </div>

          <div
            style={{
              display: 'inline-flex',
              backgroundColor: 'var(--surface-raised)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
              padding: '2px',
              gap: '2px'
            }}
          >
            {[
              { id: 'ambos', label: 'Combinado' },
              { id: 'heatmap', label: 'Calor' },
              { id: 'shotmap', label: 'Chutes (xG)' }
            ].map((tab) => {
              const ativo = modo === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModo(tab.id)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.72rem',
                    fontWeight: ativo ? 700 : 500,
                    borderRadius: '4px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: ativo ? 'var(--accent)' : 'transparent',
                    color: ativo ? 'var(--accent-foreground)' : 'var(--text-secondary)',
                    transition: 'all 150ms ease'
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMostrarCentroide(!mostrarCentroide)}
            className="touch-tactile"
            style={{
              padding: '4px 8px',
              fontSize: '0.7rem',
              fontWeight: 600,
              borderRadius: 'var(--radius-control)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: mostrarCentroide ? 'var(--surface-card)' : 'transparent',
              color: mostrarCentroide ? 'var(--accent)' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
            title="Alternar exibição do ponto médio de posicionamento no gramado"
          >
            🎯 Centroide
          </button>

          {perspectiva === '2d' && (
            <button
              type="button"
              onClick={() => setMostrarGradeTatica((v) => !v)}
              className="touch-tactile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                fontSize: '0.7rem',
                fontWeight: 600,
                borderRadius: 'var(--radius-control)',
                border: '1px solid var(--border-subtle)',
                backgroundColor: mostrarGradeTatica ? 'var(--surface-card)' : 'transparent',
                color: mostrarGradeTatica ? 'var(--accent)' : 'var(--text-muted)',
                cursor: 'pointer'
              }}
              title="Exibir grade tática de 18 zonas (terços e corredores)"
            >
              <Grid size={12} />
              18 Zonas
            </button>
          )}
        </div>
      </div>

      {/* CONTAINER DO GRAMADO (3D OU 2D) */}
      {perspectiva === '3d' ? (
        <div
          style={{
            position: 'relative',
            width: '100%',
            backgroundColor: '#0d1d12',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-panel)',
            padding: '24px 12px 18px',
            overflow: 'hidden',
            display: 'flex',
            justifyContent: 'center',
            boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.5)'
          }}
        >
          <SpatialPitch3D
            heatmap={calorValido}
            shotmap={chutesValidos}
            posicao={posicao}
            modo={modo}
            largura={180}
            onHoverShot={(s) => setHoveredShot(s)}
          />
        </div>
      ) : (
        /* CONTAINER DO GRAMADO SVG 2D COM KDE CONTÍNUO */
        <div
          style={{
            position: 'relative',
            width: '100%',
            backgroundColor: '#0F1E15',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-panel)',
            padding: '12px 12px 10px',
            overflow: 'hidden',
            boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.45)'
          }}
        >
        <svg
          viewBox="-4 -4 113 76"
          style={{ width: '100%', height: 'auto', display: 'block' }}
          role="img"
          aria-label="Mapa espacial de calor KDE e finalizações no gramado de futebol"
        >
          <defs>
            {/* Clip Path dos limites do campo (105x68) */}
            <clipPath id="pitch-clip">
              <rect x="0" y="0" width="105" height="68" rx="1.2" />
            </clipPath>
            <linearGradient id="pitch-turf-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14291D" />
              <stop offset="50%" stopColor="#183222" />
              <stop offset="100%" stopColor="#13261B" />
            </linearGradient>
          </defs>

          {/* ================= 1. FUNDO E FAIXAS DO GRAMADO ================= */}
          <rect
            x="0"
            y="0"
            width="105"
            height="68"
            rx="1.2"
            fill="url(#pitch-turf-grad)"
            stroke="rgba(241, 232, 222, 0.42)"
            strokeWidth="0.55"
          />

          {/* Faixas verticais sutis de corte de grama */}
          {[1, 3, 5, 7, 9].map((i) => (
            <rect
              key={i}
              x={i * (105 / 10)}
              y="0"
              width={105 / 10}
              height="68"
              fill="#21402D"
              fillOpacity="0.34"
            />
          ))}

          {/* ================= 2. CAMADA DE HEATMAP KDE CONTÍNUO ================= */}
          {(modo === 'ambos' || modo === 'heatmap') && heatmapKdeUrl && (
            <g clipPath="url(#pitch-clip)">
              <image
                href={heatmapKdeUrl}
                x="0"
                y="0"
                width="105"
                height="68"
                preserveAspectRatio="none"
                opacity="0.92"
                style={{ imageRendering: 'auto' }}
              />
            </g>
          )}

          {/* ================= 2b. GRADE TÁTICA OPCIONAL (18 ZONAS) ================= */}
          {mostrarGradeTatica && (
            <g clipPath="url(#pitch-clip)" stroke="rgba(241, 232, 222, 0.22)" strokeWidth="0.32" strokeDasharray="1.5,1.5">
              {/* Terços e divisões longitudinais (6 colunas) */}
              {[17.5, 35, 70, 87.5].map((xLine) => (
                <line key={`vx-${xLine}`} x1={xLine} y1="0" x2={xLine} y2="68" />
              ))}
              {/* Corredores horizontais (3 faixas) */}
              {[13.84, 54.16].map((yLine) => (
                <line key={`hy-${yLine}`} x1="0" y1={yLine} x2="105" y2={yLine} />
              ))}
            </g>
          )}

          {/* ================= 3. LINHAS OFICIAIS DO CAMPO (FIFA 105x68) ================= */}
          <g stroke="rgba(241, 232, 222, 0.55)" strokeWidth="0.45" fill="none">
            {/* Linha de Meio-Campo e Círculo Central */}
            <line x1="52.5" y1="0" x2="52.5" y2="68" />
            <circle cx="52.5" cy="34" r="9.15" />
            <circle cx="52.5" cy="34" r="0.6" fill="rgba(241, 232, 222, 0.7)" />

            {/* Grande Área Esquerda (Defesa) */}
            <rect x="0" y="13.84" width="16.5" height="40.32" />
            <rect x="0" y="24.84" width="5.5" height="18.32" />
            <circle cx="11" cy="34" r="0.5" fill="rgba(241, 232, 222, 0.7)" />
            <path d="M 16.5 26.7 A 9.15 9.15 0 0 1 16.5 41.3" />

            {/* Grande Área Direita (Ataque) */}
            <rect x="88.5" y="13.84" width="16.5" height="40.32" />
            <rect x="99.5" y="24.84" width="5.5" height="18.32" />
            <circle cx="94" cy="34" r="0.5" fill="rgba(241, 232, 222, 0.7)" />
            <path d="M 88.5 26.7 A 9.15 9.15 0 0 0 88.5 41.3" />

            {/* Arcos de escanteio */}
            <path d="M 1.4 0 A 1.4 1.4 0 0 1 0 1.4" />
            <path d="M 103.6 0 A 1.4 1.4 0 0 0 105 1.4" />
            <path d="M 0 66.6 A 1.4 1.4 0 0 1 1.4 68" />
            <path d="M 105 66.6 A 1.4 1.4 0 0 0 103.6 68" />

            {/* Balizas (Gols) com preenchimento sutil de rede */}
            <rect x="-2" y="30.34" width="2" height="7.32" fill="rgba(241, 232, 222, 0.08)" strokeWidth="0.55" />
            <rect x="105" y="30.34" width="2" height="7.32" fill="rgba(241, 232, 222, 0.08)" strokeWidth="0.55" />
          </g>

          {/* Indicador de Direção de Ataque */}
          <g opacity="0.72">
            <text
              x="52.5"
              y="66.2"
              textAnchor="middle"
              fontSize="2.1"
              fontWeight="700"
              fill="#D6CFC4"
              style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
            >
              DIREÇÃO DO ATAQUE ➔
            </text>
          </g>

          {/* ================= 4. MARCADOR DE CENTROIDE MÉDIO TÁTICO ================= */}
          {mostrarCentroide && (
            <g clipPath="url(#pitch-clip)">
              <circle
                cx={telem.cxMetros}
                cy={telem.cyMetros}
                r="3.8"
                fill="rgba(241, 232, 222, 0.12)"
                stroke="#F1E8DE"
                strokeWidth="0.55"
                strokeDasharray="1.2,0.8"
                opacity="0.92"
              />
              <circle cx={telem.cxMetros} cy={telem.cyMetros} r="1.2" fill="#FEF08A" stroke="#14291D" strokeWidth="0.35" />
              <line x1={telem.cxMetros - 5} y1={telem.cyMetros} x2={telem.cxMetros + 5} y2={telem.cyMetros} stroke="#F1E8DE" strokeWidth="0.35" opacity="0.75" />
              <line x1={telem.cxMetros} y1={telem.cyMetros - 5} x2={telem.cxMetros} y2={telem.cyMetros + 5} stroke="#F1E8DE" strokeWidth="0.35" opacity="0.75" />
              <text
                x={telem.cxMetros}
                y={telem.cyMetros - 5.5}
                textAnchor="middle"
                fontSize="2.1"
                fontWeight="800"
                fill="#FEF08A"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {telem.cxMetros}m
              </text>
            </g>
          )}

          {/* ================= 5. CAMADA DE SHOTMAP (FINALIZAÇÕES & xG) ================= */}
          {(modo === 'ambos' || modo === 'shotmap') && (
            <g>
              {chutesValidos.map((chute, i) => {
                const cx = chute.x_metros != null ? Number(chute.x_metros) : (Number(chute.x_origem || 85) / 100) * 105;
                const cy = chute.y_metros != null ? Number(chute.y_metros) : (Number(chute.y_origem || 50) / 100) * 68;
                const xg = Math.max(0.03, Number(chute.xg) || 0.1);
                const raio = Math.min(4.2, Math.max(1.45, Math.sqrt(xg) * 4.6));

                const isGol = chute.resultado === 'goal';
                const isSalvo = chute.resultado === 'save';

                const fillCor = isGol ? '#34D399' : isSalvo ? '#F59E0B' : 'rgba(241, 232, 222, 0.28)';
                const strokeCor = isGol ? '#FEF08A' : isSalvo ? '#14291D' : '#F1E8DE';

                return (
                  <g
                    key={chute.id_evento || i}
                    style={{ cursor: 'pointer', transition: 'transform 150ms ease' }}
                    onMouseEnter={() => setHoveredShot({ ...chute, cx, cy })}
                    onMouseLeave={() => setHoveredShot(null)}
                  >
                    {isGol && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={raio + 1.5}
                        fill="rgba(52, 211, 153, 0.22)"
                        stroke="#FEF08A"
                        strokeWidth="0.42"
                        strokeDasharray="1.1,0.8"
                      />
                    )}

                    <circle
                      cx={cx}
                      cy={cy}
                      r={raio}
                      fill={fillCor}
                      fillOpacity={isGol ? 0.96 : isSalvo ? 0.88 : 0.72}
                      stroke={strokeCor}
                      strokeWidth={isGol ? '0.65' : '0.5'}
                    />
                  </g>
                );
              })}
            </g>
          )}
        </svg>

        {/* LEGENDA TÉRMICA CONTÍNUA + SHOTMAP */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginTop: '8px',
            paddingTop: '8px',
            borderTop: '1px solid rgba(241, 232, 222, 0.12)',
            fontSize: '0.68rem',
            color: '#C7BFB2'
          }}
        >
          {(modo === 'ambos' || modo === 'heatmap') && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="font-mono" style={{ opacity: 0.85 }}>Densidade:</span>
              <span>Baixa</span>
              <div
                style={{
                  width: '104px',
                  height: '7px',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, rgba(74,158,92,0.5) 0%, #6EB256 24%, #EAB308 50%, #EA580C 72%, #DC2626 88%, #FEF08A 100%)',
                  border: '1px solid rgba(241, 232, 222, 0.22)'
                }}
              />
              <span>Pico</span>
            </div>
          )}
          {(modo === 'ambos' || modo === 'shotmap') && (
            <div className="font-mono" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span><span style={{ color: '#34D399' }}>●</span> Gol</span>
              <span><span style={{ color: '#F59E0B' }}>●</span> Defendido</span>
              <span><span style={{ color: '#F1E8DE' }}>○</span> Fora / Bloq.</span>
              <span style={{ opacity: 0.75 }}>(Tamanho = xG)</span>
            </div>
          )}
        </div>

        {/* TOOLTIP FLUTUANTE AO PASSAR O MOUSE EM UM CHUTE */}
        {hoveredShot && (
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              maxWidth: 'calc(100% - 24px)',
              backgroundColor: 'var(--surface-panel)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-control)',
              padding: '8px 12px',
              boxShadow: 'var(--shadow-editorial)',
              fontSize: '0.74rem',
              pointerEvents: 'none',
              zIndex: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: 'var(--text-primary)' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: hoveredShot.resultado === 'goal' ? 'var(--positive)' : 'var(--accent)'
                }}
              />
              <span>
                {hoveredShot.resultado === 'goal'
                  ? '⚽ GOL CATALOGADO'
                  : hoveredShot.resultado === 'save'
                  ? '🧤 Defesa do Goleiro'
                  : '❌ Finalização Bloqueada / Fora'}
              </span>
              {hoveredShot.minuto && <span className="font-mono">({hoveredShot.minuto}')</span>}
            </div>
            <div style={{ color: 'var(--text-secondary)', marginTop: '3px' }}>
              Probabilidade (xG): <strong className="font-mono" style={{ color: 'var(--accent)' }}>{Number(hoveredShot.xg).toFixed(2)}</strong>
              {hoveredShot.parte_corpo ? ` • ${hoveredShot.parte_corpo}` : ''}
              {hoveredShot.situacao ? ` • ${hoveredShot.situacao}` : ''}
            </div>
          </div>
        )}
      </div>
      )}

      {/* ================= TELEMETRIA ESPACIAL INTEGRADA (TERÇOS & CORREDORES) ================= */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
        {/* Painel 1: Ocupação por Terços Longitudinal */}
        <div style={{ backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-control)', padding: '10px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
              Terços do Campo
            </span>
            <span className="font-mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--accent)' }}>
              Bloco {telem.altura}
            </span>
          </div>
          {/* Barra tripla empilhada */}
          <div style={{ display: 'flex', height: '8px', borderRadius: '4px', overflow: 'hidden', backgroundColor: 'var(--surface-panel)', marginBottom: '6px' }}>
            <div title={`Defesa: ${telem.tercos.defensivo_pct}%`} style={{ width: `${telem.tercos.defensivo_pct}%`, backgroundColor: 'var(--border-strong)' }} />
            <div title={`Meio: ${telem.tercos.central_pct}%`} style={{ width: `${telem.tercos.central_pct}%`, backgroundColor: 'var(--accent)' }} />
            <div title={`Ataque: ${telem.tercos.ofensivo_pct}%`} style={{ width: `${telem.tercos.ofensivo_pct}%`, backgroundColor: 'var(--positive)' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
            <span>Def: <strong>{telem.tercos.defensivo_pct}%</strong></span>
            <span>Meio: <strong>{telem.tercos.central_pct}%</strong></span>
            <span>Atq: <strong style={{ color: 'var(--text-primary)' }}>{telem.tercos.ofensivo_pct}%</strong></span>
          </div>
        </div>

        {/* Painel 2: Ocupação por Corredores Transversais */}
        <div style={{ backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-control)', padding: '10px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
              Corredores de Ação
            </span>
            <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              Centroide: {telem.cxMetros}m
            </span>
          </div>
          {/* Barra tripla empilhada */}
          <div style={{ display: 'flex', height: '8px', borderRadius: '4px', overflow: 'hidden', backgroundColor: 'var(--surface-panel)', marginBottom: '6px' }}>
            <div title={`Flanco Esquerdo: ${telem.corredores.flanco_esquerdo_pct}%`} style={{ width: `${telem.corredores.flanco_esquerdo_pct}%`, backgroundColor: '#3B82F6' }} />
            <div title={`Centro: ${telem.corredores.zona_central_pct}%`} style={{ width: `${telem.corredores.zona_central_pct}%`, backgroundColor: 'var(--accent)' }} />
            <div title={`Flanco Direito: ${telem.corredores.flanco_direito_pct}%`} style={{ width: `${telem.corredores.flanco_direito_pct}%`, backgroundColor: '#EC4899' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
            <span>Esq: <strong>{telem.corredores.flanco_esquerdo_pct}%</strong></span>
            <span>Centro: <strong style={{ color: 'var(--text-primary)' }}>{telem.corredores.zona_central_pct}%</strong></span>
            <span>Dir: <strong>{telem.corredores.flanco_direito_pct}%</strong></span>
          </div>
        </div>
      </div>

      {/* LEGENDA TÉCNICA E RESUMO DE xG COM HONESTIDADE DE DADOS */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          fontSize: '0.72rem',
          color: 'var(--text-secondary)',
          backgroundColor: 'var(--surface-raised)',
          padding: '8px 12px',
          borderRadius: 'var(--radius-control)',
          border: '1px solid var(--border-subtle)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: 'var(--positive)', display: 'inline-block' }} />
            <strong>Gol ({statsMapa.gols})</strong>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: 'var(--accent)', display: 'inline-block' }} />
            No Alvo
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '9px', height: '9px', borderRadius: '50%', border: '1.5px solid var(--negative)', backgroundColor: 'var(--surface-card)', display: 'inline-block' }} />
            Bloqueado / Fora
          </span>
          <span style={{ color: 'var(--text-muted)' }}>• Amostras: {calorValido.length}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="font-mono tabular-nums" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            xG Acumulado: <span style={{ color: 'var(--accent)' }}>{statsMapa.totalXg}</span> ({statsMapa.xgPorChute}/chute)
          </span>
        </div>
      </div>

      {/* Rótulo de Honestidade de Dados */}
      <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', textAlign: 'right', fontStyle: 'italic' }}>
        ℹ️ {telem.fonte}
      </div>
    </div>
  );
}
