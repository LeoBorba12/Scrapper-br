import React, { useState, useEffect } from 'react';
import { Sparkles, ShieldAlert, Trophy, HelpCircle, Sliders, RotateCcw, BookOpen, CheckCircle2, Share2 } from 'lucide-react';
import ClubBadge from './ClubBadge';
import { MetricTooltip } from './EconometriaVisuals';
import OraculoShareModal from './OraculoShareModal';

const METODOLOGIAS_GUIA = [
  {
    titulo: '1. Pi-Ratings Dinâmicos (Casa e Fora)',
    didatica: 'Nota de força que cada time ganha e perde a cada jogo — separando desempenho em casa e fora e considerando o saldo de gols sem deixar uma goleada isolada distorcer tudo.',
    motivo: 'Nos benchmarks acadêmicos internacionais (Soccer Prediction Challenge), é o indicador de força mais consistente para futebol.',
    fraco: 'Reage gradualmente: se um time contratar 8 titulares novos de uma vez, leva algumas rodadas para refletir totalmente o novo patamar.'
  },
  {
    titulo: '2. Matriz Dixon-Coles (1997)',
    didatica: 'Converte a expectativa de gols (ex.: 1.5 x 1.0) em probabilidades para todos os placares possíveis (0x0, 1x0, 2x1...), corrigindo o viés que subestimava empates de poucos gols.',
    motivo: 'Padrão ouro mundial para gerar Fair Odds coerentes em 1X2, Over/Under e Ambas Marcam a partir do mesmo motor.',
    fraco: 'Não antecipa choques extremos dentro do jogo, como uma expulsão aos 10 minutos ou chuva torrencial alagando o campo.'
  },
  {
    titulo: '3. Processo em Campo (xG, Field Tilt & PPDA)',
    didatica: 'Olha quem criou as melhores chances de gol (xG), quem dominou o campo de ataque (Field Tilt) e quem pressionou mais alto (PPDA), não só o placar bruto.',
    motivo: 'No curto prazo, sorte ou um goleiro inspirado mascaram o placar; o processo prevê melhor os jogos seguintes.',
    fraco: 'Em poucas rodadas, não captura sozinho finalizadores muito acima da média nem a fase individual do goleiro.'
  },
  {
    titulo: '4. Impacto de Desfalques (RAPM & WAR)',
    didatica: 'O RAPM usa Regressão Ridge para medir quantos gols de saldo um titular agrega ao time (descontando companheiros e adversários). O WAR traduz isso em pontos na tabela.',
    motivo: 'Permite simular em 1 clique o impacto real de um craque suspenso ou lesionado.',
    fraco: 'Quando dois titulares jogam quase sempre juntos, há colinearidade para separar o mérito exato de cada um; mede apenas titulares.'
  },
  {
    titulo: '5. Cansaço de Calendário (Rest Advantage)',
    didatica: 'Compara quantos dias cada clube descansou desde o último jogo (ex.: quem jogou Libertadores na quarta contra quem teve a semana livre).',
    motivo: 'Variável contextual comprovada em esportes de calendário intenso como o Brasileirão.',
    fraco: 'Não detecta automaticamente se o técnico poupou titulares escalando reservas na partida anterior.'
  },
  {
    titulo: '6. Incerteza (Glicko-2 + Conformal Prediction)',
    didatica: 'Sinaliza o grau de previsibilidade do confronto (Alta Confiança, Moderada ou Jogo Imprevisível) conforme a regularidade recente dos times.',
    motivo: 'Transparência científica: evita vender falsa certeza em jogos altamente caóticos.',
    fraco: 'A cobertura estatística vale para o conjunto de muitos jogos, nunca como garantia em uma partida isolada.'
  },
  {
    titulo: '7. Peso Financeiro e Estrutural',
    didatica: 'Usa porte financeiro do clube, modelo SAF e mercado da cidade-sede (PIB e população) como ponto de partida estrutural para simular a temporada.',
    motivo: 'Na Economia do Esporte, folha salarial e receita explicam 60%–80% da tabela no longo prazo.',
    fraco: 'Não impede crises internas em elencos caros nem campanhas surpreendentes de clubes de orçamento enxuto.'
  },
  {
    titulo: '8. Simulação Monte Carlo + Backtest em RPS',
    didatica: 'Simula o restante do Brasileirão 1.200 vezes para projetar Título, G-4 e Z-4, e testa o motor no passado (2024–2025) usando RPS (Ranked Probability Score).',
    motivo: 'Prova objetivamente fora da amostra se o modelo híbrido supera o modelo simples.',
    fraco: 'A projeção depende da qualidade dos parâmetros atuais — mudanças bruscas no meio do ano exigem novas rodadas para recalibrar.'
  }
];

export default function OraculoPreditivoView() {
  const [subTab, setSubTab] = useState('partida'); // 'partida' | 'campeonato' | 'metodologia'
  const [modoQuant, setModoQuant] = useState(false); // false = Modo Simples (Leigos), true = Modo Quant

  const [clubes, setClubes] = useState([]);
  const [elencosRapm, setElencosRapm] = useState({});
  const [suspensosAutoMap, setSuspensosAutoMap] = useState({});
  const [jogosSugeridos, setJogosSugeridos] = useState([]);
  const [mandante, setMandante] = useState('Flamengo');
  const [visitante, setVisitante] = useState('Palmeiras');
  const [desfalquesM, setDesfalquesM] = useState([]);
  const [desfalquesV, setDesfalquesV] = useState([]);
  const [descansoM, setDescansoM] = useState(4);
  const [descansoV, setDescansoV] = useState(4);

  const [simulacao, setSimulacao] = useState(null);
  const [loadingSim, setLoadingSim] = useState(false);

  const [projecaoCamp, setProjecaoCamp] = useState([]);
  const [confrontosRodada, setConfrontosRodada] = useState([]);
  const [palpitesRodada, setPalpitesRodada] = useState({});
  const [campMeta, setCampMeta] = useState({ simulacoes: 2500, metodo: 'dixon_coles_jogo_a_jogo', jogosFuturos: 0 });
  const [backtest, setBacktest] = useState([]);
  const [loadingCamp, setLoadingCamp] = useState(false);
  const [shareAberto, setShareAberto] = useState(false);

  useEffect(() => {
    fetch('/api/oraculo-preditivo/clubes')
      .then((r) => r.json())
      .then((d) => {
        if (d.sucesso) {
          setClubes(d.clubes || []);
          setElencosRapm(d.elencos_rapm || {});
          setSuspensosAutoMap(d.suspensos_auto || {});
          setJogosSugeridos(d.jogos_sugeridos || []);
          const autoM = (d.suspensos_auto?.Flamengo || []).map((s) => s.id_jogador);
          const autoV = (d.suspensos_auto?.Palmeiras || []).map((s) => s.id_jogador);
          if (autoM.length) setDesfalquesM(autoM);
          if (autoV.length) setDesfalquesV(autoV);
        }
      })
      .catch(() => {});

    fetch('/api/oraculo-preditivo/backtest')
      .then((r) => r.json())
      .then((d) => {
        if (d.sucesso) setBacktest(d.backtest || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!mandante || !visitante || mandante === visitante) return;
    setLoadingSim(true);
    fetch('/api/oraculo-preditivo/simular-partida', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mandante,
        visitante,
        desfalques_mandante: desfalquesM,
        desfalques_visitante: desfalquesV,
        dias_descanso_mandante: descansoM,
        dias_descanso_visitante: descansoV
      })
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.sucesso) setSimulacao(d);
        setLoadingSim(false);
      })
      .catch(() => setLoadingSim(false));
  }, [mandante, visitante, desfalquesM, desfalquesV, descansoM, descansoV]);

  useEffect(() => {
    if (subTab !== 'campeonato' || projecaoCamp.length > 0) return;
    setLoadingCamp(true);
    fetch('/api/oraculo-preditivo/simular-campeonato')
      .then((r) => r.json())
      .then((d) => {
        if (d.sucesso) {
          setProjecaoCamp(d.projecao || []);
          setConfrontosRodada(d.confrontos_rodada || []);
          setCampMeta({
            simulacoes: d.simulacoes || 2500,
            metodo: d.metodo || 'forca_discreta',
            jogosFuturos: d.jogos_futuros_usados || 0,
          });
        }
        setLoadingCamp(false);
      })
      .catch(() => setLoadingCamp(false));
  }, [subTab, projecaoCamp.length]);

  const atualizarPalpiteRodada = (chave, valor) => {
    const proximo = chave === '__reset__' ? {} : { ...palpitesRodada };
    if (chave !== '__reset__') {
      if (proximo[chave] === valor || !valor) {
        delete proximo[chave];
      } else {
        proximo[chave] = valor;
      }
    }
    setPalpitesRodada(proximo);
    setLoadingCamp(true);
    fetch('/api/oraculo-preditivo/simular-campeonato', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ palpites: proximo }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.sucesso) {
          setProjecaoCamp(d.projecao || []);
          setConfrontosRodada(d.confrontos_rodada || []);
        }
        setLoadingCamp(false);
      })
      .catch(() => setLoadingCamp(false));
  };

  const toggleDesfalque = (lado, idJogador) => {
    if (lado === 'M') {
      setDesfalquesM((prev) => (prev.includes(idJogador) ? prev.filter((x) => x !== idJogador) : [...prev, idJogador]));
    } else {
      setDesfalquesV((prev) => (prev.includes(idJogador) ? prev.filter((x) => x !== idJogador) : [...prev, idJogador]));
    }
  };

  const elencoM = elencosRapm[mandante] || [];
  const elencoV = elencosRapm[visitante] || [];
  const probs = simulacao?.probabilidades;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%' }}>
      {/* CABEÇALHO DO ORÁCULO PREDITIVO */}
      <div className="soft-card" style={{ padding: '20px 22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              ● Simulador Estatístico • Série A 2026
            </div>
            <h1 className="font-editorial" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0' }}>
              Oráculo Preditivo
            </h1>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0, maxWidth: '720px' }}>
              Escolha um confronto, teste o impacto de desfalques ou cansaço e veja de forma clara o que pesa nas chances de cada equipe.
            </p>
          </div>

          {/* Seletor Modo Simples vs Modo Quant */}
          <div style={{ display: 'inline-flex', padding: '4px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
            <button
              onClick={() => setModoQuant(false)}
              style={{
                padding: '7px 14px',
                borderRadius: 'var(--radius-control)',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 700,
                backgroundColor: !modoQuant ? 'var(--accent)' : 'transparent',
                color: !modoQuant ? 'var(--accent-foreground)' : 'var(--text-secondary)'
              }}
            >
              Modo Simples (Para Todos)
            </button>
            <button
              onClick={() => setModoQuant(true)}
              style={{
                padding: '7px 14px',
                borderRadius: 'var(--radius-control)',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 700,
                backgroundColor: modoQuant ? 'var(--accent)' : 'transparent',
                color: modoQuant ? 'var(--accent-foreground)' : 'var(--text-secondary)'
              }}
            >
              Modo Quant (Avançado)
            </button>
          </div>
        </div>

        {/* Sub-abas */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '16px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', flexWrap: 'wrap' }}>
          {[
            { id: 'partida', label: 'Simulador de Partida ("E se...?")', icon: Sliders },
            { id: 'campeonato', label: 'Projeção do Campeonato (Monte Carlo)', icon: Trophy },
            { id: 'metodologia', label: 'Como Funciona & Pontos Fracos', icon: BookOpen }
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-control)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-raised)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: '0.82rem',
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer'
                }}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= SUB-ABA 1: SIMULADOR DE PARTIDA ================= */}
      {subTab === 'partida' && (
        <>
          {/* Passo 1: Seleção do Confronto + Chips da Rodada */}
          <div className="soft-card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
              <span className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                1. Escolha o Confronto ou Clique em um Jogo da Rodada
              </span>
              {(desfalquesM.length > 0 || desfalquesV.length > 0 || descansoM !== 4 || descansoV !== 4) && (
                <button
                  onClick={() => { setDesfalquesM([]); setDesfalquesV([]); setDescansoM(4); setDescansoV(4); }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'none', border: '1px solid var(--border-subtle)', borderRadius: '4px', padding: '4px 10px', color: 'var(--text-secondary)', fontSize: '0.74rem', cursor: 'pointer' }}
                >
                  <RotateCcw size={13} /> Resetar Cenário
                </button>
              )}
            </div>

            {jogosSugeridos.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                {jogosSugeridos.map((j) => (
                  <button
                    key={j.id_partida}
                    onClick={() => {
                      setMandante(j.mandante);
                      setVisitante(j.visitante);
                      setDesfalquesM((suspensosAutoMap[j.mandante] || []).map((s) => s.id_jogador));
                      setDesfalquesV((suspensosAutoMap[j.visitante] || []).map((s) => s.id_jogador));
                    }}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: (mandante === j.mandante && visitante === j.visitante) ? 'var(--accent-soft)' : 'var(--surface-raised)',
                      color: (mandante === j.mandante && visitante === j.visitante) ? 'var(--accent)' : 'var(--text-secondary)',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                    title={j.label_brt || j.data || ''}
                  >
                    {j.mandante} × {j.visitante}{j.data_br && j.horario ? ` (${j.data_br} ${j.horario})` : ''}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', alignItems: 'center' }}>
              <div>
                <label className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>MANDANTE (EM CASA)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ClubBadge nome={mandante} size={26} />
                  <select
                    value={mandante}
                    onChange={(e) => {
                      const clb = e.target.value;
                      setMandante(clb);
                      setDesfalquesM((suspensosAutoMap[clb] || []).map((s) => s.id_jogador));
                    }}
                    style={{ flex: 1, padding: '8px 10px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontWeight: 700 }}
                  >
                    {clubes.map((c) => <option key={c.clube} value={c.clube}>{c.clube}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>VISITANTE (FORA)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ClubBadge nome={visitante} size={26} />
                  <select
                    value={visitante}
                    onChange={(e) => {
                      const clb = e.target.value;
                      setVisitante(clb);
                      setDesfalquesV((suspensosAutoMap[clb] || []).map((s) => s.id_jogador));
                    }}
                    style={{ flex: 1, padding: '8px 10px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontWeight: 700 }}
                  >
                    {clubes.map((c) => <option key={c.clube} value={c.clube}>{c.clube}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Passo 2: Veredito em Linguagem Humana + Barra Visual */}
          {simulacao && probs && (
            <div className="soft-card" style={{ padding: '20px 22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {simulacao.veredito.manchete}
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                    {simulacao.veredito.resumo_leigo}
                  </p>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    className="font-mono"
                    style={{
                      padding: '4px 10px',
                      borderRadius: '4px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      backgroundColor: simulacao.incerteza.nivel_confianca === 'Alta Confiança' ? 'var(--positive-bg)' : 'var(--negative-bg)',
                      color: simulacao.incerteza.nivel_confianca === 'Alta Confiança' ? 'var(--positive)' : 'var(--negative)'
                    }}
                  >
                    {simulacao.incerteza.nivel_confianca} (±{simulacao.incerteza.margem_conformal_pct}%)
                  </span>
                  <button
                    onClick={() => setShareAberto(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--surface-raised)',
                      color: 'var(--text-primary)',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Share2 size={13} />
                    <span>Card X</span>
                  </button>
                </div>
              </div>

              {/* Sinais Dinâmicos Ao Vivo (Forma 5J + Troca de Técnico + Suspensos Auto) */}
              {simulacao.contexto_dinamico && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px', fontSize: '0.75rem' }}>
                  {[
                    { nome: mandante, forma: simulacao.contexto_dinamico.forma_mandante, tec: simulacao.contexto_dinamico.tecnico_mandante },
                    { nome: visitante, forma: simulacao.contexto_dinamico.forma_visitante, tec: simulacao.contexto_dinamico.tecnico_visitante }
                  ].map((lado) => (
                    <div key={lado.nome} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '5px 10px', borderRadius: '4px', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{lado.nome}:</strong>
                      <span style={{ display: 'inline-flex', gap: '3px' }}>
                        {(lado.forma?.forma_string || []).map((res, idx) => (
                          <span
                            key={idx}
                            className="font-mono"
                            style={{
                              width: '18px',
                              height: '18px',
                              borderRadius: '3px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              backgroundColor: res === 'V' ? 'var(--positive-bg)' : res === 'D' ? 'var(--negative-bg)' : 'var(--surface-panel)',
                              color: res === 'V' ? 'var(--positive)' : res === 'D' ? 'var(--negative)' : 'var(--text-muted)'
                            }}
                          >
                            {res}
                          </span>
                        ))}
                      </span>
                      {lado.tec?.troca_recente && (
                        <span className="font-mono" style={{ color: 'var(--negative)', fontWeight: 700 }}>
                          🔄 Novo Técnico ({lado.tec.jogos_sequencia}j)
                        </span>
                      )}
                    </div>
                  ))}
                  {simulacao.contexto_dinamico.clima_prejogo && (
                    <div className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 10px', borderRadius: '4px', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                      <span>{simulacao.contexto_dinamico.clima_prejogo.chuva_mm >= 1 ? '🌧️' : '☀️'}</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{simulacao.contexto_dinamico.clima_prejogo.cidade}:</strong>
                      <span>{simulacao.contexto_dinamico.clima_prejogo.temperatura_c}°C • {simulacao.contexto_dinamico.clima_prejogo.chuva_mm}mm • {simulacao.contexto_dinamico.clima_prejogo.vento_kmh} km/h</span>
                    </div>
                  )}
                </div>
              )}

              {/* Barra Tricolor de Probabilidades */}
              <div style={{ display: 'flex', height: '32px', borderRadius: 'var(--radius-control)', overflow: 'hidden', border: '1px solid var(--border-subtle)', marginBottom: '14px' }}>
                <div className="font-mono" style={{ width: `${probs.prob_mandante}%`, backgroundColor: '#22C55E', color: '#052E16', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem' }}>
                  {mandante.slice(0, 3).toUpperCase()} {probs.prob_mandante}%
                </div>
                <div className="font-mono" style={{ width: `${probs.prob_empate}%`, backgroundColor: '#334155', color: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.78rem' }}>
                  EMP {probs.prob_empate}%
                </div>
                <div className="font-mono" style={{ width: `${probs.prob_visitante}%`, backgroundColor: '#F59E0B', color: '#1F1300', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem' }}>
                  {visitante.slice(0, 3).toUpperCase()} {probs.prob_visitante}%
                </div>
              </div>

              {/* Resumo Rápido de Gols & Placares */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
                  <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>PLACAR ESPERADO (xG)</div>
                  <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {simulacao.lambda_mandante} × {simulacao.lambda_visitante}
                  </div>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
                  <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>MAIS DE 2.5 GOLS</div>
                  <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--accent)', marginTop: '2px' }}>{probs.prob_over_2_5}%</div>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
                  <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>AMBAS MARCAM (BTTS)</div>
                  <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>{probs.prob_btts_sim}%</div>
                </div>
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
                  <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>PLACAR MAIS PROVÁVEL</div>
                  <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {probs.top_placares?.[0]?.placar} ({probs.top_placares?.[0]?.prob_pct}%)
                  </div>
                </div>
                {modoQuant && (
                  <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-control)', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
                    <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>FAIR ODDS (1 / X / 2)</div>
                    <div className="font-mono" style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--accent)', marginTop: '4px' }}>
                      {probs.fair_odd_mandante} / {probs.fair_odd_empate} / {probs.fair_odd_visitante}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Passo 3: Simulador Interativo "E se...?" (Desfalques via RAPM/WAR & Descanso) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            <div className="soft-card" style={{ padding: '18px 20px' }}>
              <div className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: '6px' }}>
                2. Simulador "E se...?" — Desfalques &amp; Cansaço
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
                Clique em qualquer titular abaixo para simular sua ausência (impacto calculado via RAPM/WAR):
              </p>

              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Desfalques no {mandante}:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {elencoM.length > 0 ? elencoM.map((p) => {
                    const out = desfalquesM.includes(p.id_jogador);
                    return (
                      <button
                        key={p.id_jogador}
                        onClick={() => toggleDesfalque('M', p.id_jogador)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '4px',
                          border: `1px solid ${out ? 'var(--negative)' : 'var(--border-subtle)'}`,
                          backgroundColor: out ? 'var(--negative-bg)' : 'var(--surface-raised)',
                          color: out ? 'var(--negative)' : 'var(--text-secondary)',
                          fontSize: '0.75rem',
                          fontWeight: out ? 700 : 500,
                          cursor: 'pointer'
                        }}
                      >
                        {out ? '✕ FORA: ' : ''}{p.nome} {modoQuant ? `(+${p.war_pts} WAR)` : ''}
                      </button>
                    );
                  }) : <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Sem titulares RAPM mapeados para este clube.</span>}
                </div>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Desfalques no {visitante}:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {elencoV.length > 0 ? elencoV.map((p) => {
                    const out = desfalquesV.includes(p.id_jogador);
                    return (
                      <button
                        key={p.id_jogador}
                        onClick={() => toggleDesfalque('V', p.id_jogador)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '4px',
                          border: `1px solid ${out ? 'var(--negative)' : 'var(--border-subtle)'}`,
                          backgroundColor: out ? 'var(--negative-bg)' : 'var(--surface-raised)',
                          color: out ? 'var(--negative)' : 'var(--text-secondary)',
                          fontSize: '0.75rem',
                          fontWeight: out ? 700 : 500,
                          cursor: 'pointer'
                        }}
                      >
                        {out ? '✕ FORA: ' : ''}{p.nome} {modoQuant ? `(+${p.war_pts} WAR)` : ''}
                      </button>
                    );
                  }) : <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Sem titulares RAPM mapeados para este clube.</span>}
                </div>
              </div>

              {/* Controle simples de Descanso */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
                <div>
                  <label className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    DESCANSO {mandante.toUpperCase()}
                  </label>
                  <select value={descansoM} onChange={(e) => setDescansoM(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.78rem' }}>
                    <option value={2}>Maratona (2 dias)</option>
                    <option value={4}>Normal (4 dias)</option>
                    <option value={7}>Semana Livre (7 dias)</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    DESCANSO {visitante.toUpperCase()}
                  </label>
                  <select value={descansoV} onChange={(e) => setDescansoV(Number(e.target.value))} style={{ width: '100%', padding: '6px', borderRadius: '4px', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', fontSize: '0.78rem' }}>
                    <option value={2}>Maratona (2 dias)</option>
                    <option value={4}>Normal (4 dias)</option>
                    <option value={7}>Semana Livre (7 dias)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Passo 4: Por que o Oráculo pensa assim? */}
            {simulacao && (
              <div className="soft-card" style={{ padding: '18px 20px' }}>
                <div className="font-mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: '6px' }}>
                  3. Por que o Oráculo pensa assim? (Decomposição)
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
                  Verde favorece o <strong>{mandante}</strong>; âmbar favorece o <strong>{visitante}</strong>:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {simulacao.decomposicao.map((d) => {
                    const val = Number(d.impacto_saldo) || 0;
                    const pct = Math.min(100, Math.abs(val) * 140);
                    const isM = val >= 0;
                    return (
                      <div key={d.fator}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '3px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{d.fator}</span>
                          <span className="font-mono" style={{ fontWeight: 700, color: isM ? 'var(--positive)' : 'var(--negative)' }}>
                            {val >= 0 ? `+${val.toFixed(2)}` : val.toFixed(2)} gols
                          </span>
                        </div>
                        <div style={{ height: '6px', borderRadius: '999px', backgroundColor: 'var(--surface-raised)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.max(4, pct)}%`, height: '100%', backgroundColor: isM ? '#22C55E' : '#F59E0B' }} />
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>{d.explicacao}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ================= SUB-ABA 2: PROJEÇÃO DO CAMPEONATO (MONTE CARLO + ECONOMIA) ================= */}
      {subTab === 'campeonato' && (
        <div className="soft-card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Projeção Monte Carlo — Brasileirão Série A 2026 ({campMeta.simulacoes.toLocaleString('pt-BR')} Simulações)
            </h2>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '999px',
                background: campMeta.metodo === 'dixon_coles_jogo_a_jogo' ? 'rgba(90, 103, 62, 0.16)' : 'rgba(133, 87, 59, 0.14)',
                color: campMeta.metodo === 'dixon_coles_jogo_a_jogo' ? 'var(--accent-olive, #5A673E)' : 'var(--accent-terracotta, #85573B)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {campMeta.metodo === 'dixon_coles_jogo_a_jogo'
                ? `Dixon-Coles jogo-a-jogo • ${campMeta.jogosFuturos} confrontos • Critérios CBF`
                : 'Força discreta • Critérios CBF'}
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 14px 0' }}>
            Simula cada partida restante pelo modelo <strong>Dixon-Coles</strong> (com mando de campo e soma zero) e ordena a tabela pelos critérios oficiais da CBF (Pontos, Vitórias, Saldo de Gols e Gols Pró).
          </p>
          {confrontosRodada.length > 0 && (
            <div style={{ marginBottom: '16px', padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                <div>
                  <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                    Simulador Interativo da Rodada (&ldquo;E se...?&rdquo;)
                  </strong>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '8px' }}>
                    Fixe resultados (Mandante / Empate / Visitante) e recalcule o Z-4 e a tabela na hora.
                  </span>
                </div>
                {Object.keys(palpitesRodada).length > 0 && (
                  <button
                    onClick={() => {
                      setPalpitesRodada({});
                      atualizarPalpiteRodada('__reset__', null);
                    }}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--surface-card)',
                      color: 'var(--text-secondary)',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Limpar palpites ({Object.keys(palpitesRodada).length})
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '8px' }}>
                {confrontosRodada.map((cf) => {
                  const sel = palpitesRodada[cf.chave] || '';
                  return (
                    <div key={cf.chave} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '6px 10px', borderRadius: '6px', backgroundColor: 'var(--surface-card)', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {cf.mandante} × {cf.visitante}
                        </div>
                        <div className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {cf.data_br && cf.horario_brt ? `${cf.data_br} ${cf.horario_brt} • ` : ''}{cf.prob_mandante}% / {cf.prob_empate}% / {cf.prob_visitante}%
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        {[
                          { k: '1', label: 'M' },
                          { k: 'X', label: 'E' },
                          { k: '2', label: 'V' },
                        ].map((opt) => (
                          <button
                            key={opt.k}
                            onClick={() => atualizarPalpiteRodada(cf.chave, opt.k)}
                            className="font-mono"
                            style={{
                              width: '26px',
                              height: '26px',
                              borderRadius: '4px',
                              border: `1px solid ${sel === opt.k ? 'var(--accent)' : 'var(--border-subtle)'}`,
                              backgroundColor: sel === opt.k ? 'var(--accent)' : 'var(--surface-raised)',
                              color: sel === opt.k ? 'var(--accent-foreground)' : 'var(--text-secondary)',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {loadingCamp ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>Executando {campMeta.simulacoes.toLocaleString('pt-BR')} simulações Monte Carlo...</div>
          ) : (
            <div style={{ overflowX: 'auto', width: '100%' }}>
              <table className="editorial-table" style={{ width: '100%', fontSize: '0.78rem', tableLayout: 'auto' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '8px 6px', width: '32px' }}>#</th>
                    <th style={{ padding: '8px 6px' }}>Clube</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>J</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>Pts</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>
                      <MetricTooltip align="right" label="Proj." what={`Pontuação final média nas ${campMeta.simulacoes.toLocaleString('pt-BR')} simulações.`} how="Soma os pontos atuais com os placares simulados jogo a jogo via Dixon-Coles." />
                    </th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>
                      <MetricTooltip align="right" label="Prior" what="Pontuação esperada apenas por orçamento, SAF e mercado IBGE." how="Serve como régua para medir quem está superando ou decepcionando o orçamento." />
                    </th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>Título</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>G-4</th>
                    <th style={{ padding: '8px 6px', textAlign: 'right' }}>Z-4</th>
                  </tr>
                </thead>
                <tbody>
                  {projecaoCamp.map((c) => (
                    <tr key={c.clube}>
                      <td className="font-mono" style={{ padding: '8px 6px', fontWeight: 700 }}>{c.rank_projetado}</td>
                      <td style={{ padding: '8px 6px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                          <ClubBadge nome={c.clube} size={18} />
                          <span>
                            <span style={{ display: 'block', lineHeight: 1.2 }}>{c.clube}</span>
                            <span style={{ display: 'block', fontSize: '0.66rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                              {c.tier_economico}{c.eh_saf ? ' • SAF' : ''}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right', color: 'var(--text-muted)' }}>{c.jogos}</td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 700 }}>{c.pontos_atuais}</td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 800, color: 'var(--accent)' }}>{c.pontos_projetados.toFixed(1)}</td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right', color: 'var(--text-secondary)' }}>{c.prior_economico_pts.toFixed(1)}</td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 700, color: c.prob_titulo_pct >= 10 ? 'var(--positive)' : 'var(--text-muted)' }}>{c.prob_titulo_pct.toFixed(1)}%</td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right' }}>{c.prob_g4_pct.toFixed(1)}%</td>
                      <td className="font-mono" style={{ padding: '8px 6px', textAlign: 'right', fontWeight: c.prob_z4_pct >= 25 ? 800 : 500, color: c.prob_z4_pct >= 25 ? 'var(--negative)' : 'var(--text-muted)' }}>{c.prob_z4_pct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-ABA 3: METODOLOGIA DIDÁTICA, BACKTEST & PONTOS FRACOS ================= */}
      {subTab === 'metodologia' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {backtest.length > 0 && (
            <div className="soft-card" style={{ padding: '18px 20px' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 6px 0' }}>
                Validação Científica Fora da Amostra (Walk-Forward Série A 2024–2025)
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
                Quanto <strong>menor</strong> o RPS (Ranked Probability Score) e o Log-Loss, mais calibrado e preciso é o modelo.
              </p>
              <table className="editorial-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th>Modelo Avaliado</th>
                    <th>Janela</th>
                    <th style={{ textAlign: 'right' }}>Jogos</th>
                    <th style={{ textAlign: 'right' }}>RPS (menor = melhor)</th>
                    <th style={{ textAlign: 'right' }}>Log-Loss</th>
                    <th style={{ textAlign: 'right' }}>Brier Score</th>
                  </tr>
                </thead>
                <tbody>
                  {backtest.map((b) => (
                    <tr key={b.modelo}>
                      <td style={{ fontWeight: 700, color: b.modelo.includes('Híbrido') ? 'var(--accent)' : 'var(--text-primary)' }}>{b.modelo}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{b.janela}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{b.partidas_avaliadas}</td>
                      <td className="font-mono" style={{ textAlign: 'right', fontWeight: 800, color: b.modelo.includes('Híbrido') ? 'var(--positive)' : 'var(--text-primary)' }}>{Number(b.rps).toFixed(4)}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{Number(b.log_loss).toFixed(4)}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{Number(b.brier_score).toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
            {METODOLOGIAS_GUIA.map((m) => (
              <div key={m.titulo} className="soft-card" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <h3 style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>{m.titulo}</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text-primary)' }}>Explicação simples:</strong> {m.didatica}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--positive)' }}>Por que usamos:</strong> {m.motivo}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--negative)', backgroundColor: 'var(--negative-bg)', padding: '8px 10px', borderRadius: '4px', lineHeight: 1.45 }}>
                  <strong>Ponto fraco / Limitação honesta:</strong> {m.fraco}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <OraculoShareModal
        aberto={shareAberto}
        onClose={() => setShareAberto(false)}
        mandante={mandante}
        visitante={visitante}
        simulacao={simulacao}
        desfalquesMCount={desfalquesM.length}
        desfalquesVCount={desfalquesV.length}
      />
    </div>
  );
}
