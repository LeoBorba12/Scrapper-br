import React, { useState, useEffect, useMemo } from 'react';
import { 
  Award, TrendingUp, BarChart3, ShieldCheck, Search, Users,
  Check, Info, ChevronRight, Filter, Database, Sparkles, Activity, Download
} from 'lucide-react';
import { MetricTooltip, ScoreBar, RapmDivergingBar, ClubXptsScatterChart, EvolucaoTabelaChart } from './EconometriaVisuals';
import TendenciasTaticasView from './TendenciasTaticasView';
import SpatialPitchMap from './SpatialPitchMap';
import GoalMouthMap from './GoalMouthMap';

export default function MetricasAvancadasView({ darkMode }) {
  const [activeSubTab, setActiveSubTab] = useState('rankings'); // 'rankings' | 'clubes' | 'atleta' | 'governanca'
  const [meta, setMeta] = useState(null);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // Rankings state
  const [metricaSelecionada, setMetricaSelecionada] = useState('xg');
  const [minMinutos, setMinMinutos] = useState(450);
  const [rankings, setRankings] = useState([]);
  const [loadingRankings, setLoadingRankings] = useState(false);
  const [filtroPosicao, setFiltroPosicao] = useState('');
  const [filtroClubeId, setFiltroClubeId] = useState('');
  const [filtroSub23, setFiltroSub23] = useState(false);
  const [filtroBusca, setFiltroBusca] = useState('');

  // Clubes state
  const [clubes, setClubes] = useState([]);
  const [evolucaoClubes, setEvolucaoClubes] = useState([]);
  const [loadingClubes, setLoadingClubes] = useState(false);
  const [clubeSelecionado, setClubeSelecionado] = useState(null);
  const [clubeDetalhe, setClubeDetalhe] = useState(null);
  const [loadingClubeDetalhe, setLoadingClubeDetalhe] = useState(false);

  // Atleta busca e detalhe
  const [atletaBuscaId, setAtletaBuscaId] = useState(null);
  const [atletaDetalhe, setAtletaDetalhe] = useState(null);
  const [atletaSpatial, setAtletaSpatial] = useState(null);
  const [loadingAtleta, setLoadingAtleta] = useState(false);

  // Motor Econométrico state (Fase 1, Fase 2 RAPM & Fase 3 PAdj/Sub-23/Goleiros)
  const [econAtletas, setEconAtletas] = useState([]);
  const [econClubes, setEconClubes] = useState([]);
  const [econRapm, setEconRapm] = useState([]);
  const [econGoleiros, setEconGoleiros] = useState([]);
  const [econPosicao, setEconPosicao] = useState('');
  const [econKPrior, setEconKPrior] = useState(450);
  const [econSub23, setEconSub23] = useState(false);
  const [loadingEcon, setLoadingEcon] = useState(false);

  // Buscador de Jogadores Similares
  const [simAlvoId, setSimAlvoId] = useState('');
  const [simMesmaPos, setSimMesmaPos] = useState(true);
  const [simDados, setSimDados] = useState(null);
  const [loadingSim, setLoadingSim] = useState(false);

  // Comparador 1x1 & Percentis por Posição
  const [cmpAtletaA, setCmpAtletaA] = useState('');
  const [cmpAtletaB, setCmpAtletaB] = useState('');
  const [cmpDados, setCmpDados] = useState(null);
  const [loadingCmp, setLoadingCmp] = useState(false);

  useEffect(() => {
    if (econAtletas.length >= 2 && !cmpAtletaA && !cmpAtletaB) {
      setCmpAtletaA(String(econAtletas[0].atleta_id_canonico));
      setCmpAtletaB(String(econAtletas[1].atleta_id_canonico));
    }
  }, [econAtletas, cmpAtletaA, cmpAtletaB]);

  useEffect(() => {
    if (activeSubTab !== 'econometria' || !cmpAtletaA) return;
    setLoadingCmp(true);
    const qs = new URLSearchParams({ atleta_a: cmpAtletaA });
    if (cmpAtletaB) qs.set('atleta_b', cmpAtletaB);
    fetch(`/api/metricas-avancadas/econometria/comparar-percentis?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.sucesso) setCmpDados(d);
        setLoadingCmp(false);
      })
      .catch(() => setLoadingCmp(false));
  }, [activeSubTab, cmpAtletaA, cmpAtletaB]);

  // 1. Carregar metadados + lista dos 20 clubes para filtros
  useEffect(() => {
    fetch('/api/metricas-avancadas/meta')
      .then(r => r.json())
      .then(data => {
        if (data.sucesso) setMeta(data.metadados);
        setLoadingMeta(false);
      })
      .catch(() => setLoadingMeta(false));

    fetch('/api/metricas-avancadas/clubes')
      .then(r => r.json())
      .then(data => {
        if (data.sucesso) setClubes(data.clubes || []);
      })
      .catch(() => {});
  }, []);

  // 2. Carregar rankings (com filtros de recrutamento)
  useEffect(() => {
    if (activeSubTab !== 'rankings') return;
    setLoadingRankings(true);
    let url = `/api/metricas-avancadas/rankings?metrica=${metricaSelecionada}&min_minutos=${minMinutos}&limite=50`;
    if (filtroPosicao) url += `&posicao=${encodeURIComponent(filtroPosicao)}`;
    if (filtroClubeId) url += `&clube_id=${encodeURIComponent(filtroClubeId)}`;
    if (filtroSub23) url += `&sub23=1`;

    fetch(url)
      .then(r => r.json())
      .then(data => {
        if (data.sucesso) setRankings(data.ranking);
        setLoadingRankings(false);
      })
      .catch(() => setLoadingRankings(false));
  }, [activeSubTab, metricaSelecionada, minMinutos, filtroPosicao, filtroClubeId, filtroSub23]);

  // 3. Carregar clubes + evolução jogo a jogo
  useEffect(() => {
    if (activeSubTab !== 'clubes') return;
    setLoadingClubes(true);
    Promise.all([
      fetch('/api/metricas-avancadas/clubes').then(r => r.json()),
      fetch('/api/metricas-avancadas/evolucao-rodadas').then(r => r.json())
    ])
      .then(([dc, de]) => {
        if (dc.sucesso) setClubes(dc.clubes || []);
        if (de.sucesso) setEvolucaoClubes(de.clubes || []);
        setLoadingClubes(false);
      })
      .catch(() => setLoadingClubes(false));
  }, [activeSubTab]);

  // 4. Carregar Motor Econométrico (Atletas EB+PAdj, Clubes, RAPM e Goleiros)
  useEffect(() => {
    if (activeSubTab !== 'econometria') return;
    setLoadingEcon(true);
    const urlAtletas = `/api/metricas-avancadas/econometria/atletas?min_minutos=270&k_prior=${econKPrior}&limite=30${econPosicao ? `&posicao=${encodeURIComponent(econPosicao)}` : ''}${econSub23 ? '&sub23=1' : ''}`;
    Promise.all([
      fetch(urlAtletas).then(r => r.json()),
      fetch('/api/metricas-avancadas/econometria/clubes').then(r => r.json()),
      fetch('/api/metricas-avancadas/econometria/rapm?min_jogos=15&limite=25').then(r => r.json()),
      fetch(`/api/metricas-avancadas/econometria/goleiros?k_prior=${econKPrior}&limite=20`).then(r => r.json())
    ])
      .then(([da, dc, dr, dg]) => {
        if (da.sucesso) {
          const lista = da.ranking || [];
          setEconAtletas(lista);
          if (!simAlvoId && lista.length > 0) setSimAlvoId(String(lista[0].atleta_id_canonico));
        }
        if (dc.sucesso) setEconClubes(dc.clubes || []);
        if (dr.sucesso) setEconRapm(dr.ranking || []);
        if (dg.sucesso) setEconGoleiros(dg.goleiros || []);
        setLoadingEcon(false);
      })
      .catch(() => setLoadingEcon(false));
  }, [activeSubTab, econPosicao, econKPrior, econSub23]);

  useEffect(() => {
    if (activeSubTab !== 'econometria' || !simAlvoId) return;
    setLoadingSim(true);
    fetch(`/api/metricas-avancadas/econometria/similares?atleta_id=${simAlvoId}&limite=8&mesma_posicao=${simMesmaPos ? 1 : 0}`)
      .then(r => r.json())
      .then(d => {
        if (d.sucesso) setSimDados(d);
        setLoadingSim(false);
      })
      .catch(() => setLoadingSim(false));
  }, [activeSubTab, simAlvoId, simMesmaPos]);

  // 4. Carregar detalhe de clube
  useEffect(() => {
    if (!clubeSelecionado) return;
    setLoadingClubeDetalhe(true);
    fetch(`/api/metricas-avancadas/clubes/${clubeSelecionado}`)
      .then(r => r.json())
      .then(data => {
        if (data.sucesso) setClubeDetalhe(data);
        setLoadingClubeDetalhe(false);
      })
      .catch(() => setLoadingClubeDetalhe(false));
  }, [clubeSelecionado]);

  // 5. Carregar detalhe de atleta (+ heatmap/shotmap real da VM)
  const carregarAtleta = (id) => {
    setAtletaBuscaId(id);
    setActiveSubTab('atleta');
    setLoadingAtleta(true);
    setAtletaSpatial(null);
    Promise.all([
      fetch(`/api/metricas-avancadas/atletas/${id}`).then(r => r.json()),
      fetch(`/api/spatial/atleta/${id}`).then(r => r.json()).catch(() => null),
    ])
      .then(([data, spData]) => {
        if (data?.sucesso) setAtletaDetalhe(data.atleta);
        if (spData?.found) setAtletaSpatial(spData);
        setLoadingAtleta(false);
      })
      .catch(() => setLoadingAtleta(false));
  };

  // Filtro de texto no ranking
  const rankingsFiltrados = useMemo(() => {
    if (!filtroBusca.trim()) return rankings;
    const b = filtroBusca.toLowerCase();
    return rankings.filter(r => 
      (r.nome && r.nome.toLowerCase().includes(b)) || 
      (r.clube_nome && r.clube_nome.toLowerCase().includes(b))
    );
  }, [rankings, filtroBusca]);

  const metricasLabels = {
    xg: { label: 'xG', unidade: 'xG', desc: 'Qualidade acumulada das finalizações' },
    npxg: { label: 'npxG', unidade: 'npxG', desc: 'Produção esperada com bola rolando' },
    xa: { label: 'xA', unidade: 'xA', desc: 'Potencial de criação para finalização' },
    passes_progressivos: { label: 'Passes Prog.', unidade: 'passes', desc: 'Passes que avançam em direção ao gol' },
    conducoes_progressivas: { label: 'Conduções Prog.', unidade: 'conduções', desc: 'Avanços com bola dominada para o ataque' },
    passes_decisivos: { label: 'Passes Decisivos', unidade: 'passes', desc: 'Passes que geram finalização imediata' },
    grandes_chances_criadas: { label: 'Grandes Chances', unidade: 'chances', desc: 'Oportunidades claras criadas para o time' },
    dribles_certos: { label: 'Dribles Certos', unidade: 'dribles', desc: 'Fintas bem-sucedidas no 1x1' },
    recuperacoes: { label: 'Recuperações', unidade: 'rec.', desc: 'Bolas recuperadas para a equipe' },
    sca: { label: 'SCA', unidade: 'SCA', desc: 'Ações que geraram chute a gol' },
    gca: { label: 'GCA', unidade: 'GCA', desc: 'Ações diretas que converteram em gol' }
  };

  const exportarRankingsCSV = () => {
    if (!rankingsFiltrados.length) return;
    const headers = ['Rank', 'Atleta', 'Clube', 'Posicao', 'Idade', 'Minutos', metricaSelecionada, 'Por_90', 'Gols', 'xG', 'xA', 'Passes_Prog', 'Conducoes_Prog', 'Passes_Decisivos', 'Dribles_Certos', 'Recuperacoes', 'SCA', 'GCA'];
    const linhas = rankingsFiltrados.map((item, idx) => [
      idx + 1,
      `"${(item.nome || '').replace(/"/g, '""')}"`,
      `"${(item.clube_nome || '').replace(/"/g, '""')}"`,
      `"${(item.posicao || '').replace(/"/g, '""')}"`,
      item.idade ?? '',
      item.minutos ?? 0,
      item.valor ?? 0,
      item.valor_por_90 ?? 0,
      item.gols ?? 0,
      item.xg ?? 0,
      item.xa ?? 0,
      item.passes_progressivos ?? 0,
      item.conducoes_progressivas ?? 0,
      item.passes_decisivos ?? 0,
      item.dribles_certos ?? 0,
      item.recuperacoes ?? 0,
      item.sca ?? 0,
      item.gca ?? 0
    ].join(';'));
    const csv = '\uFEFF' + [headers.join(';'), ...linhas].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `futstats-scouting-${metricaSelecionada}-2026.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '24px 16px' }}>
      
      {/* ================= HEADER EDITORIAL E ATRIBUIÇÃO ================= */}
      <div 
        style={{
          borderRadius: '12px',
          border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
          backgroundColor: darkMode ? '#22201C' : '#FFFFFF',
          padding: '24px',
          marginBottom: '24px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span 
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: '#5A673E',
                  color: '#FFFFFF',
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  textTransform: 'uppercase'
                }}
              >
                <Sparkles size={12} />
                Métricas Avançadas Complementares
              </span>
              <span 
                style={{
                  fontSize: '12px',
                  color: darkMode ? '#A8A29E' : '#78716C',
                  fontWeight: 500
                }}
              >
                Temporada 2026
              </span>
            </div>
            
            <h1 
              style={{
                fontFamily: 'var(--font-heading, "Source Serif 4", serif)',
                fontSize: '26px',
                fontWeight: 700,
                color: darkMode ? '#F5F5F4' : '#1C1917',
                margin: '0 0 6px 0'
              }}
            >
              Brasileirão em Dados / DataFutebol
            </h1>
            
            <p 
              style={{
                fontSize: '13px',
                color: darkMode ? '#D6D3D1' : '#57534E',
                margin: 0,
                maxWidth: '780px',
                lineHeight: 1.5
              }}
            >
              Camada analítica complementar isolada: xG, xA, Passes Progressivos, SCA e GCA 
              rastreados pelo FotMob e reconciliados unicamente por <strong>ID Canônico</strong>. 
              Zero poluição ou alteração na base histórica canônica.
            </p>
          </div>

          {/* Atribuição Legal e Fonte */}
          <div 
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              backgroundColor: darkMode ? '#1B1A17' : '#F1E8DE',
              border: '1px solid rgba(133, 87, 59, 0.25)',
              fontSize: '11px',
              color: darkMode ? '#E7E5E4' : '#44403C',
              maxWidth: '320px'
            }}
          >
            <div style={{ fontWeight: 700, color: '#85573B', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ShieldCheck size={14} /> Atribuição Oficial
            </div>
            <div><strong>Fonte:</strong> brasileiraoemdados.com.br</div>
            <div><strong>Curadoria:</strong> Ioannis Canteiro (DataFutebol)</div>
            <div><strong>Tracking:</strong> FotMob (Eventos e Modelagem)</div>
          </div>
        </div>

        {/* CARDS DE RESUMO DA LIGA */}
        {meta && (
          <div 
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              marginTop: '20px'
            }}
          >
            <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: darkMode ? '#1A1815' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase', fontWeight: 600 }}>Atletas Auditados</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#5A673E', marginTop: '2px' }}>{meta.atletas_elegiveis}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>100% ID canônico unívoco</div>
            </div>

            <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: darkMode ? '#1A1815' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase', fontWeight: 600 }}>Clubes Série A</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#85573B', marginTop: '2px' }}>{meta.clubes_participantes}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>Todos os 20 times 2026</div>
            </div>

            <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: darkMode ? '#1A1815' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase', fontWeight: 600 }}>Gols Marcados</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: darkMode ? '#F5F5F4' : '#1C1917', marginTop: '2px' }}>{meta.soma_gols_atletas}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>853 atletas / 868 liga total</div>
            </div>

            <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: darkMode ? '#1A1815' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase', fontWeight: 600 }}>xG Acumulado</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: darkMode ? '#F5F5F4' : '#1C1917', marginTop: '2px' }}>{meta.soma_xg_atletas}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>Volume esperado de gols</div>
            </div>

            <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: darkMode ? '#1A1815' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase', fontWeight: 600 }}>Minutos Mapeados</div>
              <div style={{ fontSize: '22px', fontWeight: 800, color: darkMode ? '#F5F5F4' : '#1C1917', marginTop: '2px' }}>{meta.minutos_acumulados ? meta.minutos_acumulados.toLocaleString('pt-BR') : '59.421'}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>338 partidas monitoradas</div>
            </div>
          </div>
        )}
      </div>

      {/* ================= ABAS DE NAVEGAÇÃO INTERNA ================= */}
      <div 
        style={{
          display: 'flex',
          gap: '8px',
          borderBottom: '1px solid var(--border-subtle, rgba(0,0,0,0.1))',
          marginBottom: '20px',
          overflowX: 'auto'
        }}
      >
        <button
          onClick={() => setActiveSubTab('econometria')}
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeSubTab === 'econometria' ? '2px solid var(--accent)' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: activeSubTab === 'econometria' ? (darkMode ? '#FFFFFF' : '#1C1917') : '#78716C',
            fontWeight: activeSubTab === 'econometria' ? 700 : 500,
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap'
          }}
        >
          <TrendingUp size={16} /> Índice Econométrico
        </button>

        <button
          onClick={() => setActiveSubTab('rankings')}
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeSubTab === 'rankings' ? '2px solid #5A673E' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: activeSubTab === 'rankings' ? (darkMode ? '#FFFFFF' : '#1C1917') : '#78716C',
            fontWeight: activeSubTab === 'rankings' ? 700 : 500,
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap'
          }}
        >
          <Award size={16} /> Rankings de Atletas
        </button>

        <button
          onClick={() => setActiveSubTab('clubes')}
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeSubTab === 'clubes' ? '2px solid #85573B' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: activeSubTab === 'clubes' ? (darkMode ? '#FFFFFF' : '#1C1917') : '#78716C',
            fontWeight: activeSubTab === 'clubes' ? 700 : 500,
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap'
          }}
        >
          <BarChart3 size={16} /> Performance dos 20 Clubes
        </button>

        <button
          onClick={() => setActiveSubTab('tatica')}
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeSubTab === 'tatica' ? '2px solid #22C55E' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: activeSubTab === 'tatica' ? (darkMode ? '#FFFFFF' : '#1C1917') : '#78716C',
            fontWeight: activeSubTab === 'tatica' ? 700 : 500,
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap'
          }}
        >
          <Activity size={16} /> Tendência Tática
        </button>

        {atletaDetalhe && (
          <button
            onClick={() => setActiveSubTab('atleta')}
            style={{
              padding: '10px 18px',
              border: 'none',
              borderBottom: activeSubTab === 'atleta' ? '2px solid #5A673E' : '2px solid transparent',
              backgroundColor: 'transparent',
              color: activeSubTab === 'atleta' ? (darkMode ? '#FFFFFF' : '#1C1917') : '#78716C',
              fontWeight: activeSubTab === 'atleta' ? 700 : 500,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              whiteSpace: 'nowrap'
            }}
          >
            <Users size={16} /> Ficha: {atletaDetalhe.nome}
          </button>
        )}

        <button
          onClick={() => setActiveSubTab('governanca')}
          style={{
            padding: '10px 18px',
            border: 'none',
            borderBottom: activeSubTab === 'governanca' ? '2px solid #5A673E' : '2px solid transparent',
            backgroundColor: 'transparent',
            color: activeSubTab === 'governanca' ? (darkMode ? '#FFFFFF' : '#1C1917') : '#78716C',
            fontWeight: activeSubTab === 'governanca' ? 700 : 500,
            fontSize: '14px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap'
          }}
        >
          <Database size={16} /> Linhagem & Governança
        </button>
      </div>

      {/* ================= ABA 1: RANKINGS DE ATLETAS ================= */}
      {activeSubTab === 'rankings' && (
        <div>
          {/* BARRA DE CONTROLES E FILTROS */}
          <div 
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px',
              borderRadius: '8px',
              backgroundColor: darkMode ? '#1F1D19' : '#FFFFFF',
              border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
              marginBottom: '16px'
            }}
          >
            {/* Seletor de Métrica */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#78716C' }}>Métrica:</span>
              {Object.entries(metricasLabels).map(([chave, cfg]) => (
                <button
                  key={chave}
                  onClick={() => setMetricaSelecionada(chave)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: metricaSelecionada === chave ? 700 : 500,
                    border: '1px solid',
                    borderColor: metricaSelecionada === chave ? '#5A673E' : (darkMode ? '#333' : '#E5E7EB'),
                    backgroundColor: metricaSelecionada === chave ? (darkMode ? '#2F3622' : '#F4F6F0') : 'transparent',
                    color: metricaSelecionada === chave ? '#5A673E' : (darkMode ? '#D6D3D1' : '#4B5563'),
                    cursor: 'pointer',
                    transition: 'all 120ms ease'
                  }}
                >
                  {cfg.label}
                </button>
              ))}
            </div>

            {/* Filtros de Recrutamento, Busca e CSV */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <select
                value={filtroClubeId}
                onChange={(e) => setFiltroClubeId(e.target.value)}
                aria-label="Filtrar por clube"
                style={{
                  padding: '6px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle, #D1D5DB)',
                  backgroundColor: darkMode ? '#292524' : '#FFFFFF',
                  color: darkMode ? '#F5F5F4' : '#1C1917',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="">Todos os Clubes</option>
                {clubes.map((cl) => (
                  <option key={cl.clube_id_canonico} value={cl.clube_id_canonico}>{cl.clube_nome}</option>
                ))}
              </select>

              <select
                value={filtroPosicao}
                onChange={(e) => setFiltroPosicao(e.target.value)}
                aria-label="Filtrar por posição"
                style={{
                  padding: '6px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle, #D1D5DB)',
                  backgroundColor: darkMode ? '#292524' : '#FFFFFF',
                  color: darkMode ? '#F5F5F4' : '#1C1917',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="">Todas Posições</option>
                <option value="Atacante">Atacantes</option>
                <option value="Meia">Meias</option>
                <option value="Zagueiro">Zagueiros</option>
                <option value="Lateral">Laterais</option>
                <option value="Goleiro">Goleiros</option>
              </select>

              <button
                onClick={() => setFiltroSub23((v) => !v)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: `1px solid ${filtroSub23 ? '#5A673E' : 'var(--border-subtle, #D1D5DB)'}`,
                  backgroundColor: filtroSub23 ? '#5A673E' : (darkMode ? '#292524' : '#FFFFFF'),
                  color: filtroSub23 ? '#FFFFFF' : (darkMode ? '#F5F5F4' : '#1C1917'),
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {filtroSub23 ? '✓ Sub-23' : 'Sub-23'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', color: '#78716C' }}>Mín.:</span>
                <select
                  value={minMinutos}
                  onChange={(e) => setMinMinutos(Number(e.target.value))}
                  style={{
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-subtle, #D1D5DB)',
                    backgroundColor: darkMode ? '#292524' : '#FFFFFF',
                    color: darkMode ? '#F5F5F4' : '#1C1917',
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  <option value={90}>≥ 90 min</option>
                  <option value={450}>≥ 450 min</option>
                  <option value={900}>≥ 900 min</option>
                  <option value={1500}>≥ 1500 min</option>
                </select>
              </div>

              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 8, top: 10, color: '#A8A29E' }} />
                <input
                  type="text"
                  placeholder="Buscar atleta ou clube..."
                  value={filtroBusca}
                  onChange={(e) => setFiltroBusca(e.target.value)}
                  style={{
                    padding: '6px 10px 6px 28px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-subtle, #D1D5DB)',
                    backgroundColor: darkMode ? '#292524' : '#FFFFFF',
                    color: darkMode ? '#F5F5F4' : '#1C1917',
                    fontSize: '12px',
                    width: '165px'
                  }}
                />
              </div>

              <button
                onClick={exportarRankingsCSV}
                disabled={rankingsFiltrados.length === 0}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: '#5A673E',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: rankingsFiltrados.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: rankingsFiltrados.length === 0 ? 0.5 : 1
                }}
              >
                <Download size={13} /> Exportar CSV
              </button>
            </div>
          </div>

          {/* TABELA DE RANKINGS */}
          <div 
            style={{
              overflowX: 'auto',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
              backgroundColor: darkMode ? '#1F1D19' : '#FFFFFF'
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr 
                  style={{
                    backgroundColor: darkMode ? '#26231E' : '#FAF7F2',
                    borderBottom: '1px solid var(--border-subtle, rgba(0,0,0,0.1))',
                    color: darkMode ? '#A8A29E' : '#78716C',
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  <th style={{ padding: '12px 16px', width: '40px' }}>#</th>
                  <th style={{ padding: '12px 16px' }}>Atleta (ID Canônico)</th>
                  <th style={{ padding: '12px 16px' }}>Clube</th>
                  <th style={{ padding: '12px 16px' }}>Posição</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Minutos</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 800, color: '#5A673E' }}>
                    {metricasLabels[metricaSelecionada]?.label || 'Valor'}
                  </th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Por 90 min</th>
                  {metricaSelecionada !== 'xg' && (
                    <th style={{ padding: '12px 16px', textAlign: 'right' }}>xG</th>
                  )}
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>xA</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Passes Prog.</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>SCA</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center', width: '60px' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {loadingRankings ? (
                  <tr>
                    <td colSpan={12} style={{ padding: '32px', textAlign: 'center', color: '#78716C' }}>
                      Carregando líderes da Série A...
                    </td>
                  </tr>
                ) : rankingsFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={12} style={{ padding: '32px', textAlign: 'center', color: '#78716C' }}>
                      Nenhum atleta encontrado com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  rankingsFiltrados.map((item, idx) => (
                    <tr 
                      key={item.atleta_id_canonico}
                      style={{
                        borderBottom: '1px solid var(--border-subtle, rgba(0,0,0,0.05))',
                        backgroundColor: idx % 2 === 0 ? 'transparent' : (darkMode ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.01)'),
                        cursor: 'pointer'
                      }}
                      onClick={() => carregarAtleta(item.atleta_id_canonico)}
                    >
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: idx < 3 ? '#5A673E' : '#78716C' }}>
                        {idx + 1}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600, color: darkMode ? '#F5F5F4' : '#1C1917' }}>{item.nome}</div>
                        <div style={{ fontSize: '10px', color: '#A8A29E', fontFamily: 'var(--font-mono, monospace)' }}>
                          ID Canônico: #{item.atleta_id_canonico}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ fontWeight: 500 }}>{item.clube_nome}</span>
                        {item.clube_sigla && (
                          <span style={{ fontSize: '10px', color: '#78716C', marginLeft: '4px' }}>({item.clube_sigla})</span>
                        )}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#78716C', fontSize: '12px' }}>
                        {item.posicao || '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {item.minutos ? item.minutos.toLocaleString('pt-BR') : '0'}
                      </td>
                      <td 
                        style={{
                          padding: '12px 16px',
                          textAlign: 'right',
                          fontWeight: 800,
                          fontSize: '14px',
                          color: '#5A673E',
                          fontFamily: 'var(--font-mono, monospace)'
                        }}
                      >
                        {item.valor !== undefined ? item.valor.toFixed(2) : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)', color: '#78716C' }}>
                        {item.valor_por_90 !== undefined ? item.valor_por_90.toFixed(2) : '—'}
                      </td>
                      {metricaSelecionada !== 'xg' && (
                        <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                          {item.xg !== undefined ? item.xg.toFixed(2) : '—'}
                        </td>
                      )}
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {item.xa !== undefined ? item.xa.toFixed(2) : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {item.passes_progressivos !== undefined ? item.passes_progressivos : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {item.sca !== undefined ? item.sca : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <button 
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#5A673E',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'inline-flex'
                          }}
                          title="Ver Ficha Completa"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= ABA 2: PERFORMANCE DOS 20 CLUBES ================= */}
      {activeSubTab === 'clubes' && (
        <div>
          <EvolucaoTabelaChart clubes={evolucaoClubes} />
          <div 
            style={{
              overflowX: 'auto',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
              backgroundColor: darkMode ? '#1F1D19' : '#FFFFFF',
              marginBottom: '20px'
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr 
                  style={{
                    backgroundColor: darkMode ? '#26231E' : '#FAF7F2',
                    borderBottom: '1px solid var(--border-subtle, rgba(0,0,0,0.1))',
                    color: darkMode ? '#A8A29E' : '#78716C',
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  <th style={{ padding: '12px 16px' }}>Clube (ID Canônico)</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Jogos</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Pontos</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Gols Pró</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: '#5A673E' }}>xG Pró</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Gols Contra</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: '#85573B' }}>xG Contra</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Saldo xG</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>xPoints</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Posse %</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Field Tilt %</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>PPDA</th>
                  <th style={{ padding: '12px 16px', textAlign: 'center' }}>Elenco</th>
                </tr>
              </thead>
              <tbody>
                {loadingClubes ? (
                  <tr>
                    <td colSpan={13} style={{ padding: '32px', textAlign: 'center', color: '#78716C' }}>
                      Carregando métricas dos 20 clubes da Série A...
                    </td>
                  </tr>
                ) : (
                  clubes.map((c, idx) => (
                    <tr 
                      key={c.clube_id_canonico}
                      style={{
                        borderBottom: '1px solid var(--border-subtle, rgba(0,0,0,0.05))',
                        backgroundColor: clubeSelecionado === c.clube_id_canonico ? (darkMode ? '#2C2A25' : '#F5EFE6') : (idx % 2 === 0 ? 'transparent' : (darkMode ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.01)')),
                        cursor: 'pointer'
                      }}
                      onClick={() => setClubeSelecionado(c.clube_id_canonico)}
                    >
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 700, color: darkMode ? '#F5F5F4' : '#1C1917' }}>{c.clube_nome}</div>
                        <div style={{ fontSize: '10px', color: '#A8A29E', fontFamily: 'var(--font-mono, monospace)' }}>
                          ID Canônico: #{c.clube_id_canonico}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>{c.jogos}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 800 }}>{c.pontos}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>{c.gols_pro}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: '#5A673E', fontFamily: 'var(--font-mono, monospace)' }}>
                        {c.xg ? c.xg.toFixed(2) : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>{c.gols_contra}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: '#85573B', fontFamily: 'var(--font-mono, monospace)' }}>
                        {c.xg_contra ? c.xg_contra.toFixed(2) : '—'}
                      </td>
                      <td 
                        style={{
                          padding: '12px 16px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: c.saldo_xg_liquido >= 0 ? '#5A673E' : '#85573B',
                          fontFamily: 'var(--font-mono, monospace)'
                        }}
                      >
                        {c.saldo_xg_liquido > 0 ? `+${c.saldo_xg_liquido.toFixed(2)}` : c.saldo_xg_liquido ? c.saldo_xg_liquido.toFixed(2) : '0.00'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {c.xpts ? c.xpts.toFixed(1) : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {c.posse_pct ? `${c.posse_pct.toFixed(1)}%` : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {c.field_tilt_pct ? `${c.field_tilt_pct.toFixed(1)}%` : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono, monospace)' }}>
                        {c.ppda ? c.ppda.toFixed(1) : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <span 
                          style={{
                            fontSize: '11px',
                            color: '#5A673E',
                            fontWeight: 600,
                            textDecoration: 'underline'
                          }}
                        >
                          Ver elenco
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* DETALHE DO CLUBE SELECIONADO (ELENCO AVANÇADO) */}
          {clubeDetalhe && (
            <div 
              style={{
                borderRadius: '8px',
                border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
                backgroundColor: darkMode ? '#1F1D19' : '#FFFFFF',
                padding: '20px'
              }}
            >
              <h3 
                style={{
                  fontFamily: 'var(--font-heading, "Source Serif 4", serif)',
                  margin: '0 0 16px 0',
                  color: darkMode ? '#F5F5F4' : '#1C1917',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                Elenco Avançado: {clubeDetalhe.clube.clube_nome} ({clubeDetalhe.elenco.length} atletas)
              </h3>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ backgroundColor: darkMode ? '#26231E' : '#FAF7F2', borderBottom: '1px solid rgba(0,0,0,0.08)', color: '#78716C' }}>
                      <th style={{ padding: '8px 12px' }}>Atleta</th>
                      <th style={{ padding: '8px 12px' }}>Posição</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Minutos</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Gols</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right', color: '#5A673E', fontWeight: 700 }}>xG</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>xG / 90</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Assist.</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>xA</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Passes Prog.</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>SCA</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>GCA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clubeDetalhe.elenco.map(a => (
                      <tr 
                        key={a.atleta_id_canonico}
                        style={{ borderBottom: '1px solid rgba(0,0,0,0.05)', cursor: 'pointer' }}
                        onClick={() => carregarAtleta(a.atleta_id_canonico)}
                      >
                        <td style={{ padding: '8px 12px', fontWeight: 600 }}>{a.nome}</td>
                        <td style={{ padding: '8px 12px', color: '#78716C' }}>{a.posicao || '—'}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace' }}>{a.minutos}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700 }}>{a.gols}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', color: '#5A673E', fontWeight: 700, fontFamily: 'monospace' }}>
                          {a.xg ? a.xg.toFixed(2) : '—'}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace', color: '#78716C' }}>
                          {a.xg_por_90 ? a.xg_por_90.toFixed(2) : '—'}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right' }}>{a.assistencias}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace' }}>
                          {a.xa ? a.xa.toFixed(2) : '—'}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace' }}>{a.passes_progressivos}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace' }}>{a.sca}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace' }}>{a.gca}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= ABA 3: FICHA DE ATLETA (PLAYERCARD AVANÇADO) ================= */}
      {activeSubTab === 'atleta' && atletaDetalhe && (
        <div 
          style={{
            borderRadius: '12px',
            border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
            backgroundColor: darkMode ? '#1F1D19' : '#FFFFFF',
            padding: '24px'
          }}
        >
          {/* TOPO DA FICHA */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '12px', color: '#5A673E', fontWeight: 700, textTransform: 'uppercase' }}>
                  {atletaDetalhe.posicao || 'Jogador de Linha'}
                </span>
                <span style={{ fontSize: '11px', color: '#A8A29E' }}>•</span>
                <span style={{ fontSize: '12px', color: '#78716C', fontWeight: 500 }}>
                  {atletaDetalhe.clube_nome}
                </span>
              </div>
              <h2 style={{ fontFamily: 'var(--font-heading, "Source Serif 4", serif)', fontSize: '28px', fontWeight: 700, margin: '0 0 4px 0', color: darkMode ? '#F5F5F4' : '#1C1917' }}>
                {atletaDetalhe.nome}
              </h2>
              {atletaDetalhe.nome_completo && atletaDetalhe.nome_completo !== atletaDetalhe.nome && (
                <div style={{ fontSize: '13px', color: '#78716C' }}>{atletaDetalhe.nome_completo}</div>
              )}
              <div style={{ fontSize: '11px', color: '#A8A29E', fontFamily: 'monospace', marginTop: '4px' }}>
                ID Canônico: #{atletaDetalhe.atleta_id_canonico} | Reconciliação: {atletaDetalhe.metodo_reconciliacao} ({atletaDetalhe.status_reconciliacao})
              </div>
            </div>

            <button
              onClick={() => setActiveSubTab('rankings')}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: '1px solid #D1D5DB',
                backgroundColor: 'transparent',
                color: '#78716C',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Voltar aos Rankings
            </button>
          </div>

          {/* GRID DE SCOUTS AVANÇADOS */}
          <div 
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '12px',
              marginBottom: '24px'
            }}
          >
            <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Minutagem</div>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.minutos} min</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>{atletaDetalhe.jogos} jogos ({atletaDetalhe.titularidades} tit.)</div>
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Gols vs xG</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#5A673E', marginTop: '2px' }}>
                {atletaDetalhe.gols} <span style={{ fontSize: '13px', color: '#78716C', fontWeight: 500 }}>({atletaDetalhe.xg.toFixed(2)} xG)</span>
              </div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>{atletaDetalhe.xg_por_90.toFixed(2)} xG por 90</div>
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Assistências vs xA</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#85573B', marginTop: '2px' }}>
                {atletaDetalhe.assistencias} <span style={{ fontSize: '13px', color: '#78716C', fontWeight: 500 }}>({atletaDetalhe.xa.toFixed(2)} xA)</span>
              </div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>{atletaDetalhe.xa_por_90.toFixed(2)} xA por 90</div>
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Passes Progressivos</div>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.passes_progressivos}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>{atletaDetalhe.passes_prog_por_90.toFixed(2)} por 90</div>
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Criação de Chutes (SCA)</div>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.sca}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>{atletaDetalhe.sca_por_90.toFixed(2)} por 90</div>
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
              <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Criação de Gols (GCA)</div>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.gca}</div>
              <div style={{ fontSize: '11px', color: '#A8A29E' }}>{atletaDetalhe.gca_por_90.toFixed(2)} por 90</div>
            </div>

            {atletaDetalhe.passes_decisivos !== undefined && (
              <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
                <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Passes Decisivos</div>
                <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.passes_decisivos}</div>
                <div style={{ fontSize: '11px', color: '#A8A29E' }}>Grandes Chances: {atletaDetalhe.grandes_chances_criadas || 0}</div>
              </div>
            )}

            {atletaDetalhe.conducoes_progressivas !== undefined && (
              <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
                <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Conduções Prog.</div>
                <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.conducoes_progressivas}</div>
                <div style={{ fontSize: '11px', color: '#A8A29E' }}>Dribles: {atletaDetalhe.dribles_certos || 0}/{atletaDetalhe.dribles_tentados || 0}</div>
              </div>
            )}

            {atletaDetalhe.desarmes_totais !== undefined && (
              <div style={{ padding: '14px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid var(--border-subtle, rgba(0,0,0,0.06))' }}>
                <div style={{ fontSize: '11px', color: '#78716C', textTransform: 'uppercase' }}>Ações Defensivas</div>
                <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '2px' }}>{atletaDetalhe.desarmes_totais}</div>
                <div style={{ fontSize: '11px', color: '#A8A29E' }}>Intercep: {atletaDetalhe.interceptacoes || 0} | Cortes: {atletaDetalhe.cortes || 0}</div>
              </div>
            )}
          </div>

          {atletaSpatial && ((atletaSpatial.heatmap?.length > 0) || (atletaSpatial.shotmap?.length > 0)) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px', marginTop: '8px' }}>
              <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid var(--border-subtle)', backgroundColor: darkMode ? '#181613' : '#FAF7F2' }}>
                <SpatialPitchMap
                  shotmap={atletaSpatial.shotmap || []}
                  heatmap={atletaSpatial.heatmap || []}
                  posicao={atletaDetalhe.posicao || atletaSpatial.posicao_primaria || 'Atacante'}
                  telemetria={atletaSpatial.telemetria_espacial || {}}
                />
              </div>
              <div style={{ padding: '16px', borderRadius: '10px', border: '1px solid var(--border-subtle)', backgroundColor: darkMode ? '#181613' : '#FAF7F2' }}>
                <GoalMouthMap
                  shotmap={atletaSpatial.shotmap || []}
                  posicao={atletaDetalhe.posicao || atletaSpatial.posicao_primaria || 'Atacante'}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= ABA TÁTICA: QUADRANTES & TENDÊNCIAS (20 CLUBES) ================= */}
      {activeSubTab === 'tatica' && (
        <TendenciasTaticasView darkMode={darkMode} />
      )}

      {/* ================= ABA 4: LINHAGEM E GOVERNANÇA ================= */}
      {activeSubTab === 'governanca' && (
        <div 
          style={{
            borderRadius: '12px',
            border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
            backgroundColor: darkMode ? '#1F1D19' : '#FFFFFF',
            padding: '24px'
          }}
        >
          <h2 
            style={{
              fontFamily: 'var(--font-heading, "Source Serif 4", serif)',
              fontSize: '22px',
              fontWeight: 700,
              margin: '0 0 16px 0',
              color: darkMode ? '#F5F5F4' : '#1C1917',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <ShieldCheck size={20} color="#5A673E" />
            Linhagem e Governança de Dados (Fase 4 & 4.1)
          </h2>

          <p style={{ fontSize: '13px', lineHeight: 1.6, color: darkMode ? '#D6D3D1' : '#44403C', marginBottom: '20px' }}>
            A integração de métricas avançadas do <strong>Brasileirão em Dados</strong> obedece a um 
            estrito protocolo de isolamento analítico e integridade relacional.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid rgba(0,0,0,0.06)' }}>
              <div style={{ fontWeight: 700, color: '#5A673E', marginBottom: '8px' }}>1. Reconciliação Multi-Tier Auditada</div>
              <div style={{ fontSize: '12px', color: '#78716C', lineHeight: 1.5 }}>
                • 717 atletas reconciliados via cruzamento FotMob ID e súmulas oficiais de escalação.<br/>
                • 0 casos ambíguos remanescentes.<br/>
                • Todos os registros possuem chave estrangeira canônica unívoca.
              </div>
            </div>

            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid rgba(0,0,0,0.06)' }}>
              <div style={{ fontWeight: 700, color: '#85573B', marginBottom: '8px' }}>2. Bloqueio de Poluição Canônica</div>
              <div style={{ fontSize: '12px', color: '#78716C', lineHeight: 1.5 }}>
                • 7 atletas novos identificados sem ID prévio foram <strong>retidos em staging</strong>.<br/>
                • 4 atletas em quarentena residual foram excluídos de produção.<br/>
                • Zero blobs espaciais, eventos brutos ou mapas carregados.
              </div>
            </div>

            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid rgba(0,0,0,0.06)' }}>
              <div style={{ fontWeight: 700, color: '#5A673E', marginBottom: '8px' }}>3. Teto Vercel e Capacidade</div>
              <div style={{ fontSize: '12px', color: '#78716C', lineHeight: 1.5 }}>
                • Banco de dados otimizado via VACUUM: <strong>82,65 MB</strong>.<br/>
                • Folga para o Soft Limit (84,00 MB): <strong>1,35 MB</strong> (≥ 1,0 MB exigido).<br/>
                • Folga para o Teto da Vercel (94,00 MB): <strong>11,35 MB</strong>.<br/>
                • Modo journal preservado em <code>delete</code>.
              </div>
            </div>

            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: darkMode ? '#181613' : '#FAF7F2', border: '1px solid rgba(0,0,0,0.06)' }}>
              <div style={{ fontWeight: 700, color: '#85573B', marginBottom: '8px' }}>4. Tabela Dedicada de Proveniência</div>
              <div style={{ fontSize: '12px', color: '#78716C', lineHeight: 1.5 }}>
                • Tabela <code>metrica_brasileirao_em_dados_proveniencia</code> isolada.<br/>
                • 737 registros com hash SHA-256 do payload, timestamp e fonte rastreáveis.<br/>
                • 100% idempotente (zero duplicidades).
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-ABA: ÍNDICE ECONOMÉTRICO (FASE 1) ================= */}
      {activeSubTab === 'econometria' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="soft-card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Índice Econométrico de Atletas (Empirical Bayes p90 + Z-Score por Posição)
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                  Taxas por 90 min ajustadas contra viés de amostra pequena com prior k = {econKPrior} min e padronização intra-posição.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <select
                  value={econPosicao}
                  onChange={(e) => setEconPosicao(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem'
                  }}
                >
                  <option value="">Todas as Posições</option>
                  <option value="Atacante">Atacantes</option>
                  <option value="Meia">Meias</option>
                  <option value="Defensor">Defensores</option>
                </select>
                <select
                  value={econKPrior}
                  onChange={(e) => setEconKPrior(Number(e.target.value))}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem'
                  }}
                >
                  <option value={450}>Prior k = 450 min (5 jogos)</option>
                  <option value={900}>Prior k = 900 min (10 jogos)</option>
                </select>
                <button
                  onClick={() => setEconSub23((v) => !v)}
                  className="font-mono"
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: econSub23 ? 'var(--accent)' : 'var(--surface-raised)',
                    border: `1px solid ${econSub23 ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    color: econSub23 ? 'var(--accent-foreground)' : 'var(--text-primary)',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {econSub23 ? '✓ Sub-23' : 'Sub-23'}
                </button>
              </div>
            </div>

            {loadingEcon ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>Calculando estimadores Empirical Bayes...</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="editorial-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Atleta</th>
                      <th>Clube</th>
                      <th>Posição</th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="Score (0–100)" what="Nota composta por função tática via Z-Score." how="Compara o atleta apenas contra jogadores da mesma macro-posição." refText=">= 80 = Elite da Série A" />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="npxG/90 EB" what="Gols esperados sem pênaltis por 90 min (Empirical Bayes)." how="Encolhido para a média da posição contra viés de poucos minutos." refText="> 0.35 = Alta ameaça de gol" />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="xA/90 EB" what="Assistências esperadas por 90 min (Empirical Bayes)." how="Mede a qualidade das chances criadas para companheiros." refText="> 0.20 = Criador de elite" />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="SCA/90 EB" what="Ações que geram finalizações (Shot-Creating Actions) por 90 min." how="Inclui passes decisivos, dribles e faltas sofridas que originam chutes." refText="> 3.5 = Alto volume criativo" />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="Passes Prog./90" what="Passes progressivos por 90 min ajustados por Empirical Bayes." how="Passes que avançam a bola significativamente em direção ao gol." refText="> 4.5 = Forte progressão" />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="PAdj Def/90" what="Ações defensivas (desarmes + interceptações + cortes) ajustadas pela posse do clube." how="Compensa times que ficam mais tempo com a bola (defendem menos minutos)." refText="> 5.0 = Forte volume defensivo" />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="Clutch 80+'" what="Gols decisivos marcados após os 80 minutos (Game State final)." how="Mede poder de decisão em reta final de jogo no acervo canônico." />
                      </th>
                      <th style={{ textAlign: 'center' }}>Idade</th>
                      <th style={{ textAlign: 'right' }}>Min</th>
                      <th style={{ textAlign: 'center' }}>Confiança</th>
                    </tr>
                  </thead>
                  <tbody>
                    {econAtletas.map((a) => (
                      <tr key={a.atleta_id_canonico}>
                        <td className="font-mono" style={{ fontWeight: 700 }}>{a.rank}</td>
                        <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{a.nome}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{a.clube_nome}</td>
                        <td><span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{a.macro_posicao}</span></td>
                        <td style={{ textAlign: 'right' }}><ScoreBar value={a.score_econometrico} /></td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{a.npxg_p90_eb.toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{a.xa_p90_eb.toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{a.sca_p90_eb.toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{a.passes_prog_p90_eb.toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{(a.padj_def_p90_eb ?? 0).toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right', color: (a.gols_decisivos_80mais || 0) > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>{a.gols_decisivos_80mais || 0}</td>
                        <td className="font-mono" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{a.idade ? `${a.idade}a` : '—'}</td>
                        <td className="font-mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{a.minutos}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: '0.7rem',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              backgroundColor: a.confianca_amostral === 'Alta' ? 'var(--positive-bg)' : 'var(--surface-raised)',
                              color: a.confianca_amostral === 'Alta' ? 'var(--positive)' : 'var(--text-secondary)',
                              fontWeight: 700
                            }}
                          >
                            {a.confianca_amostral}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* BUSCADOR DE JOGADORES SIMILARES (COSSENO 9D) */}
          <div className="soft-card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Jogadores Similares (Perfil de Campo em 9 Dimensões)
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                  Compara taxas por 90 min em finalização, criação, progressão, dribles, defesa e jogo aéreo para achar substitutos e perfis parecidos.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  value={simAlvoId}
                  onChange={(e) => setSimAlvoId(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    fontWeight: 700
                  }}
                >
                  {econAtletas.map((a) => (
                    <option key={a.atleta_id_canonico} value={a.atleta_id_canonico}>
                      {a.nome} ({a.clube_sigla || a.clube_nome})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setSimMesmaPos((v) => !v)}
                  className="font-mono"
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: simMesmaPos ? 'var(--accent)' : 'var(--surface-raised)',
                    border: `1px solid ${simMesmaPos ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    color: simMesmaPos ? 'var(--accent-foreground)' : 'var(--text-primary)',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {simMesmaPos ? '✓ Mesma Posição' : 'Todas Posições'}
                </button>
              </div>
            </div>

            {loadingSim ? (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>Calculando similaridade de perfil...</div>
            ) : simDados?.similares?.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '10px' }}>
                {simDados.similares.map((s) => (
                  <button
                    key={s.atleta_id_canonico}
                    onClick={() => carregarAtleta(s.atleta_id_canonico)}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-control)',
                      backgroundColor: 'var(--surface-raised)',
                      border: '1px solid var(--border-subtle)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>{s.nome}</strong>
                      <span className="font-mono" style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--positive)' }}>
                        {s.similaridade_pct}%
                      </span>
                    </div>
                    <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      {s.clube_nome} • {s.posicao} {s.idade ? `• ${s.idade}a` : ''}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.35 }}>
                      Traços: {(s.tracos_comuns || []).join(' • ')}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ padding: '16px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                Selecione um atleta elegível acima para ver os perfis mais parecidos.
              </div>
            )}
          </div>

          {/* COMPARADOR 1x1 & PERCENTIS POR POSIÇÃO */}
          <div className="soft-card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  Comparador 1×1 &amp; Percentis por Posição (Por 90 min)
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                  Compara dois jogadores lado a lado com percentil (P1–P99) calculado apenas contra atletas da mesma posição (mín. 270 min).
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  value={cmpAtletaA}
                  onChange={(e) => setCmpAtletaA(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    fontWeight: 700
                  }}
                >
                  {econAtletas.map((a) => (
                    <option key={a.atleta_id_canonico} value={a.atleta_id_canonico}>
                      A: {a.nome} ({a.clube_sigla || a.clube_nome})
                    </option>
                  ))}
                </select>
                <span className="font-mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>×</span>
                <select
                  value={cmpAtletaB}
                  onChange={(e) => setCmpAtletaB(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: 'var(--surface-raised)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    fontWeight: 700
                  }}
                >
                  {econAtletas.map((a) => (
                    <option key={a.atleta_id_canonico} value={a.atleta_id_canonico}>
                      B: {a.nome} ({a.clube_sigla || a.clube_nome})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingCmp ? (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>Calculando percentis por posição...</div>
            ) : cmpDados?.metricas?.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px 1fr', gap: '12px', padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)', fontSize: '0.78rem', fontWeight: 700 }}>
                  <div style={{ color: 'var(--accent-olive, #5A673E)' }}>
                    {cmpDados.atleta_a?.nome} • {cmpDados.atleta_a?.macro_posicao} ({cmpDados.atleta_a?.coorte_posicao_n || 0} na coorte)
                  </div>
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Métrica (p90)</div>
                  <div style={{ textAlign: 'right', color: 'var(--accent-terracotta, #85573B)' }}>
                    {cmpDados.atleta_b ? `${cmpDados.atleta_b.nome} • ${cmpDados.atleta_b.macro_posicao} (${cmpDados.atleta_b.coorte_posicao_n || 0} na coorte)` : '—'}
                  </div>
                </div>
                {cmpDados.metricas.map((m) => (
                  <div key={m.chave} style={{ display: 'grid', gridTemplateColumns: '1fr 150px 1fr', alignItems: 'center', gap: '12px', padding: '6px 10px', borderRadius: '6px', backgroundColor: 'var(--surface-raised)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="font-mono" style={{ fontSize: '0.76rem', fontWeight: 700, minWidth: '42px', color: m.lider === 'A' ? 'var(--positive)' : 'var(--text-primary)' }}>
                        {m.p90_a.toFixed(2)}
                      </span>
                      <div style={{ flex: 1, height: '8px', borderRadius: '999px', backgroundColor: 'var(--border-subtle)', overflow: 'hidden' }}>
                        <div style={{ width: `${m.percentil_a}%`, height: '100%', backgroundColor: 'var(--accent-olive, #5A673E)', borderRadius: '999px' }} />
                      </div>
                      <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', minWidth: '30px', textAlign: 'right' }}>P{m.percentil_a}</span>
                    </div>
                    <div style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{m.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', minWidth: '30px' }}>
                        {m.percentil_b != null ? `P${m.percentil_b}` : '—'}
                      </span>
                      <div style={{ flex: 1, height: '8px', borderRadius: '999px', backgroundColor: 'var(--border-subtle)', overflow: 'hidden', display: 'flex', justifyContent: 'flex-end' }}>
                        <div style={{ width: `${m.percentil_b || 0}%`, height: '100%', backgroundColor: 'var(--accent-terracotta, #85573B)', borderRadius: '999px' }} />
                      </div>
                      <span className="font-mono" style={{ fontSize: '0.76rem', fontWeight: 700, minWidth: '42px', textAlign: 'right', color: m.lider === 'B' ? 'var(--positive)' : 'var(--text-primary)' }}>
                        {m.p90_b != null ? m.p90_b.toFixed(2) : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '16px', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                Selecione dois atletas acima para comparar taxas por 90 minutos e percentis por posição.
              </div>
            )}
          </div>

          <div className="soft-card" style={{ padding: '18px 20px' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
              Power Ranking &amp; Eficiência dos 20 Clubes (xPTS, Saldo xG, Field Tilt &amp; PPDA)
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 14px 0' }}>
              Compara pontuação real vs. esperada (Delta xPTS) para separar desempenho sustentável de variância de curto prazo.
            </p>
            <ClubXptsScatterChart clubes={econClubes} />
            <div style={{ overflowX: 'auto' }}>
              <table className="editorial-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Clube</th>
                    <th style={{ textAlign: 'right' }}>
                      <MetricTooltip align="right" label="Power Score" what="Índice composto de força coletiva (0–100)." how="Combina xPTS (45%), Saldo xG (30%), Field Tilt (15%) e PPDA (10%)." />
                    </th>
                    <th style={{ textAlign: 'right' }}>Pts</th>
                    <th style={{ textAlign: 'right' }}>
                      <MetricTooltip align="right" label="xPTS" what="Pontos esperados (Expected Points)." how="Estima quantos pontos o time merecia pela qualidade das chances criadas e cedidas." />
                    </th>
                    <th style={{ textAlign: 'right' }}>
                      <MetricTooltip align="right" label="Delta xPTS" what="Diferença entre Pontos Reais e xPTS." how="Positivo = eficiência ou sorte acima do esperado; Negativo = time subvalorizado." />
                    </th>
                    <th style={{ textAlign: 'right' }}>
                      <MetricTooltip align="right" label="Saldo xG" what="xG a favor menos xG sofrido." how="Mede superioridade real de chances criadas sobre o adversário." />
                    </th>
                    <th style={{ textAlign: 'right' }}>
                      <MetricTooltip align="right" label="Field Tilt" what="Participação nos passes no terço final do campo." how="Acima de 55% indica forte domínio territorial ofensivo." />
                    </th>
                    <th style={{ textAlign: 'right' }}>
                      <MetricTooltip align="right" label="PPDA" what="Passes permitidos ao adversário por ação defensiva." how="Quanto MENOR o valor, mais alta e intensa é a pressão." refText="< 10.0 = Pressão de elite" />
                    </th>
                    <th>Leitura</th>
                  </tr>
                </thead>
                <tbody>
                  {econClubes.map((c) => (
                    <tr key={c.clube_id_canonico}>
                      <td className="font-mono" style={{ fontWeight: 700 }}>{c.rank_econometrico}</td>
                      <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{c.nome}</td>
                      <td className="font-mono" style={{ textAlign: 'right', fontWeight: 800, color: 'var(--accent)' }}>{c.power_score}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{c.pontos}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{c.xpts.toFixed(1)}</td>
                      <td className="font-mono" style={{ textAlign: 'right', fontWeight: 700, color: c.delta_xpts >= 0 ? 'var(--positive)' : 'var(--negative)' }}>
                        {c.delta_xpts >= 0 ? `+${c.delta_xpts.toFixed(1)}` : c.delta_xpts.toFixed(1)}
                      </td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{c.saldo_xg >= 0 ? `+${c.saldo_xg.toFixed(1)}` : c.saldo_xg.toFixed(1)}</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{c.field_tilt_pct.toFixed(1)}%</td>
                      <td className="font-mono" style={{ textAlign: 'right' }}>{c.ppda.toFixed(2)}</td>
                      <td style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{c.leitura_eficiencia}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {econRapm.length > 0 && (
            <div className="soft-card" style={{ padding: '18px 20px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                RAPM — Impacto Líquido em Campo (Regressão Ridge 2024–2026)
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 14px 0' }}>
                Estimativa econométrica do impacto marginal do atleta no saldo de gols por jogo, controlando por companheiros, adversários e vantagem de mando (+{econRapm[0]?.mando_efeito ?? 0.40} gols).
              </p>
              <div style={{ overflowX: 'auto' }}>
                <table className="editorial-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Atleta</th>
                      <th>Clube Recente</th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="RAPM (Gols/Jogo)" what="Impacto líquido marginal no saldo de gols por jogo (Regressão Ridge L2)." how="Isola o efeito do atleta controlando por companheiros, adversários e mando." refText="> +0.20 = Impacto de elite" />
                      </th>
                      <th style={{ textAlign: 'right' }}>Score RAPM (0–100)</th>
                      <th style={{ textAlign: 'right' }}>Jogos Titular</th>
                      <th style={{ textAlign: 'center' }}>Janela</th>
                    </tr>
                  </thead>
                  <tbody>
                    {econRapm.map((r) => (
                      <tr key={r.id_jogador}>
                        <td className="font-mono" style={{ fontWeight: 700 }}>{r.rank_rapm}</td>
                        <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{r.nome}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{r.clube_recente || '—'}</td>
                        <td style={{ textAlign: 'right' }}><RapmDivergingBar value={r.rapm_saldo_gols} /></td>
                        <td className="font-mono" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent)' }}>{r.rapm_score_0_100}</td>
                        <td className="font-mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{r.jogos_titular}</td>
                        <td className="font-mono" style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{r.temporadas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {econGoleiros.length > 0 && (
            <div className="soft-card" style={{ padding: '18px 20px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                Ranking Econométrico de Goleiros (Defesas/90 EB &amp; Área)
              </h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 14px 0' }}>
                Empirical Bayes p90 sobre Defesas Totais (55%) e Defesas na Área (45%). Nota: PSxG será incorporado assim que populado na fonte oficial.
              </p>
              <div style={{ overflowX: 'auto' }}>
                <table className="editorial-table" style={{ width: '100%', fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Goleiro</th>
                      <th>Clube</th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="Score GK (0–100)" what="Índice econométrico de goleiros (Empirical Bayes + Z-Score)." how="Combina Defesas/90 EB (55%) e Defesas na Área/90 EB (45%)." />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="Defesas/90 EB" what="Defesas por 90 min ajustadas por Empirical Bayes." how="Encolhido para a média dos goleiros contra amostras pequenas." />
                      </th>
                      <th style={{ textAlign: 'right' }}>
                        <MetricTooltip align="right" label="Na Área/90 EB" what="Defesas de finalizações de dentro da área por 90 min." how="Mede intervenções de alta dificuldade (chutes próximos ao gol)." />
                      </th>
                      <th style={{ textAlign: 'right' }}>% Área</th>
                      <th style={{ textAlign: 'right' }}>Min</th>
                      <th style={{ textAlign: 'center' }}>Confiança</th>
                    </tr>
                  </thead>
                  <tbody>
                    {econGoleiros.map((g) => (
                      <tr key={g.atleta_id_canonico}>
                        <td className="font-mono" style={{ fontWeight: 700 }}>{g.rank_goleiro}</td>
                        <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{g.nome}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{g.clube_nome}</td>
                        <td style={{ textAlign: 'right' }}><ScoreBar value={g.score_goleiro} /></td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{g.defesas_p90_eb.toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{g.defesas_area_p90_eb.toFixed(2)}</td>
                        <td className="font-mono" style={{ textAlign: 'right' }}>{g.pct_defesas_area.toFixed(1)}%</td>
                        <td className="font-mono" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{g.minutos}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className="font-mono" style={{ fontSize: '0.7rem', padding: '2px 7px', borderRadius: '4px', backgroundColor: g.confianca_amostral === 'Alta' ? 'var(--positive-bg)' : 'var(--surface-raised)', color: g.confianca_amostral === 'Alta' ? 'var(--positive)' : 'var(--text-secondary)', fontWeight: 700 }}>
                            {g.confianca_amostral}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= RODAPÉ COM ATRIBUIÇÃO DA FONTE ================= */}
      <footer 
        style={{
          marginTop: '32px',
          padding: '16px 20px',
          borderRadius: '8px',
          backgroundColor: darkMode ? '#181613' : '#F9F6F0',
          border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          fontSize: '12px',
          color: darkMode ? '#A8A29E' : '#78716C'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={16} color="#5A673E" />
          <span>
            <strong>Atribuição Editorial:</strong> Métricas avançadas providas por <strong>Brasileirão em Dados / DataFutebol</strong> (Ioannis Canteiro), baseadas em tracking oficial <strong>FotMob</strong>.
          </span>
        </div>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <span>Fonte: <a href="https://brasileiraoemdados.com.br" target="_blank" rel="noopener noreferrer" style={{ color: '#5A673E', fontWeight: 600 }}>brasileiraoemdados.com.br</a></span>
          <span>•</span>
          <span>Temporada: 2026</span>
          <span>•</span>
          <span>Status: Reconciliação Canônica Certificada</span>
        </div>
      </footer>

    </div>
  );
}
