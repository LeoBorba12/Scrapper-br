# -*- coding: utf-8 -*-
"""
Rotas REST do Oráculo Preditivo Interativo — FutStats 2026
Endpoints somente-leitura / simulação stateless em Python puro.
"""
import datetime
import json
import os
import sqlite3
import time
import urllib.request
from flask import Blueprint, jsonify, request

oraculo_preditivo_bp = Blueprint("oraculo_preditivo", __name__)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "data", "futebol.db")

_COORDS_CIDADES = {
    "Rio de Janeiro": (-22.9068, -43.1729),
    "São Paulo": (-23.5505, -46.6333),
    "Belo Horizonte": (-19.9167, -43.9345),
    "Porto Alegre": (-30.0346, -51.2177),
    "Salvador": (-12.9714, -38.5014),
    "Curitiba": (-25.4284, -49.2733),
    "Santos": (-23.9608, -46.3336),
    "Bragança Paulista": (-22.9527, -46.5419),
    "Mirassol": (-20.8197, -49.5206),
    "Chapecó": (-27.1004, -52.6152),
    "Belém": (-1.4558, -48.5044),
}
_CLIMA_CACHE = {}


def _obter_clima_open_meteo(cidade: str):
    """Busca clima atual/previsão na Open-Meteo (gratuito, sem API key) com cache de 30 min."""
    coords = _COORDS_CIDADES.get(cidade)
    if not coords:
        return None
    now = time.time()
    cached = _CLIMA_CACHE.get(cidade)
    if cached and (now - cached[0]) < 1800:
        return cached[1]
    lat, lon = coords
    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
        "&current=temperature_2m,precipitation,wind_speed_10m&timezone=America%2FSao_Paulo"
    )
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "FutStats/2026"})
        with urllib.request.urlopen(req, timeout=2.5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        cur_w = payload.get("current") or {}
        temp = round(float(cur_w.get("temperature_2m") or 0.0), 1)
        chuva = round(float(cur_w.get("precipitation") or 0.0), 1)
        vento = round(float(cur_w.get("wind_speed_10m") or 0.0), 1)
        cond = "Chuva Forte" if chuva >= 10.0 else ("Chuva Fraca" if chuva >= 1.0 else "Tempo Seco")
        res = {
            "cidade": cidade,
            "temperatura_c": temp,
            "chuva_mm": chuva,
            "vento_kmh": vento,
            "condicao": cond,
            "fonte": "Open-Meteo",
        }
        _CLIMA_CACHE[cidade] = (now, res)
        return res
    except Exception:
        return None


def _get_ro_db():
    if os.environ.get("VERCEL") and os.path.exists(DB_PATH):
        try:
            conn = sqlite3.connect(f"file:{os.path.abspath(DB_PATH)}?immutable=1", uri=True, timeout=15)
        except Exception:
            conn = sqlite3.connect(DB_PATH, timeout=15)
    else:
        conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    return conn


def _ultimo_descanso_clube(cur, clube: str) -> int:
    row = cur.execute(
        """
        SELECT data FROM partidas
        WHERE (mandante = ? OR visitante = ?) AND gols_mandante IS NOT NULL
        ORDER BY data DESC LIMIT 1;
        """,
        (clube, clube),
    ).fetchone()
    if not row or not row["data"]:
        return 4
    try:
        ult = datetime.date.fromisoformat(str(row["data"])[:10])
        diff = (datetime.date.today() - ult).days
        return max(2, min(10, diff))
    except Exception:
        return 4


def _calcular_forma_recente_5(cur, clube: str):
    rows = cur.execute(
        """
        SELECT mandante, visitante, gols_mandante, gols_visitante
        FROM partidas
        WHERE (LOWER(mandante) = LOWER(?) OR LOWER(visitante) = LOWER(?))
          AND gols_mandante IS NOT NULL AND gols_visitante IS NOT NULL
        ORDER BY data DESC, id_partida DESC
        LIMIT 5;
        """,
        (clube, clube),
    ).fetchall()
    pesos = [0.34, 0.25, 0.18, 0.13, 0.10]
    forma = []
    saldo_pond = 0.0
    pts = 0
    for idx, r in enumerate(rows):
        eh_m = (r["mandante"] or "").strip().lower() == clube.strip().lower()
        gp = int(r["gols_mandante"] if eh_m else r["gols_visitante"])
        gc = int(r["gols_visitante"] if eh_m else r["gols_mandante"])
        if gp > gc:
            forma.append("V")
            pts += 3
        elif gp == gc:
            forma.append("E")
            pts += 1
        else:
            forma.append("D")
        saldo_pond += (gp - gc) * pesos[idx]
    aprov = round((pts / max(len(rows) * 3, 1)) * 100.0, 1) if rows else 0.0
    return {
        "forma_string": forma,
        "saldo_ponderado": round(saldo_pond, 3),
        "aproveitamento_5j_pct": aprov,
        "jogos": len(rows),
    }


def _detectar_mudanca_tecnico(cur, clube: str):
    rows = cur.execute(
        """
        SELECT mandante, tecnico_mandante, tecnico_visitante
        FROM partidas
        WHERE (LOWER(mandante) = LOWER(?) OR LOWER(visitante) = LOWER(?))
          AND gols_mandante IS NOT NULL
          AND (tecnico_mandante IS NOT NULL OR tecnico_visitante IS NOT NULL)
        ORDER BY data DESC, id_partida DESC
        LIMIT 10;
        """,
        (clube, clube),
    ).fetchall()
    tecnicos = []
    for r in rows:
        eh_m = (r["mandante"] or "").strip().lower() == clube.strip().lower()
        t = (r["tecnico_mandante"] if eh_m else r["tecnico_visitante"]) or ""
        t = t.strip()
        if t:
            tecnicos.append(t)
    if not tecnicos:
        return {"tecnico_atual": None, "jogos_sequencia": 0, "troca_recente": False}
    atual = tecnicos[0]
    seq = 0
    for t in tecnicos:
        if t.lower() == atual.lower():
            seq += 1
        else:
            break
    houve_outro = any(t.lower() != atual.lower() for t in tecnicos)
    return {
        "tecnico_atual": atual,
        "jogos_sequencia": seq,
        "troca_recente": bool(houve_outro and seq <= 4),
    }


def _detectar_suspensos_clube(cur, clube: str):
    """Detecta suspensões automáticas na última partida da Série A 2026 (Vermelho ou 3º Amarelo)."""
    ult = cur.execute(
        """
        SELECT id_partida, data FROM partidas
        WHERE (LOWER(mandante) = LOWER(?) OR LOWER(visitante) = LOWER(?))
          AND campeonato LIKE '%Série A%' AND ano = 2026
          AND gols_mandante IS NOT NULL
        ORDER BY data DESC, id_partida DESC LIMIT 1;
        """,
        (clube, clube),
    ).fetchone()
    if not ult:
        return []
    pid = ult["id_partida"]
    cartoes_ult = cur.execute(
        """
        SELECT id_jogador, atleta, cartao FROM cartoes
        WHERE id_partida = ? AND LOWER(clube) = LOWER(?) AND id_jogador IS NOT NULL;
        """,
        (pid, clube),
    ).fetchall()
    suspensos = []
    vistos = set()
    for c_row in cartoes_ult:
        jid = int(c_row["id_jogador"])
        if jid in vistos:
            continue
        tipo = (c_row["cartao"] or "").lower()
        if "vermelho" in tipo:
            vistos.add(jid)
            suspensos.append({"id_jogador": jid, "nome": c_row["atleta"], "motivo": "Vermelho (último jogo)"})
        elif "amarelo" in tipo:
            tot_am = cur.execute(
                """
                SELECT COUNT(*) FROM cartoes c
                JOIN partidas p ON p.id_partida = c.id_partida
                WHERE c.id_jogador = ? AND LOWER(c.clube) = LOWER(?)
                  AND p.campeonato LIKE '%Série A%' AND p.ano = 2026
                  AND LOWER(c.cartao) LIKE '%amarelo%';
                """,
                (jid, clube),
            ).fetchone()[0]
            if tot_am > 0 and tot_am % 3 == 0:
                vistos.add(jid)
                suspensos.append({"id_jogador": jid, "nome": c_row["atleta"], "motivo": f"{tot_am}º Amarelo (Suspenso)"})

    # Mescla desfalques médicos/suspensos confirmados coletados (exclui 'Dúvida' do auto-check)
    try:
        med_rows = cur.execute(
            """
            SELECT id_jogador, atleta, motivo, status
            FROM desfalques_prejogo_atual
            WHERE LOWER(clube) = LOWER(?) AND status IN ('Contundido', 'Suspenso')
            """,
            (clube,),
        ).fetchall()
        for m in med_rows:
            jid = int(m["id_jogador"]) if m["id_jogador"] else None
            if jid and jid not in vistos:
                vistos.add(jid)
                suspensos.append({"id_jogador": jid, "nome": m["atleta"], "motivo": f"{m['status']}: {m['motivo']}"})
    except sqlite3.OperationalError:
        pass
    return suspensos


@oraculo_preditivo_bp.route("/api/oraculo-preditivo/clubes", methods=["GET"])
def listar_clubes_oraculo():
    conn = _get_ro_db()
    c = conn.cursor()
    try:
        # 20 clubes da Série A 2026 + Pi-Rating + Contexto Econômico
        clubes = [
            dict(r)
            for r in c.execute(
                """
                SELECT
                    e.clube, e.cidade, e.uf, e.eh_saf, e.tier_label, e.indice_orcamento,
                    e.prior_pontos_estrutural,
                    COALESCE(p.pi_home, 0.0) as pi_home,
                    COALESCE(p.pi_away, 0.0) as pi_away,
                    COALESCE(p.pi_geral, 0.0) as pi_geral,
                    COALESCE(p.incerteza_rd, 0.85) as incerteza_rd
                FROM clube_contexto_economico e
                LEFT JOIN clube_pi_ratings p ON LOWER(p.clube) = LOWER(e.clube)
                ORDER BY e.clube ASC;
                """
            ).fetchall()
        ]

        # Top titulares por clube (via RAPM) para o simulador de desfalques 1-clique
        elencos = {}
        try:
            rapm_rows = c.execute(
                """
                SELECT id_jogador, nome, clube_recente, jogos_titular, rapm_saldo_gols, rapm_score_0_100
                FROM atleta_rapm_scores
                WHERE jogos_titular >= 10 AND rapm_saldo_gols > 0.03
                ORDER BY rapm_saldo_gols DESC;
                """
            ).fetchall()
            for r in rapm_rows:
                clb = (r["clube_recente"] or "").strip()
                if not clb:
                    continue
                lista = elencos.setdefault(clb, [])
                if len(lista) < 6:
                    lista.append({
                        "id_jogador": r["id_jogador"],
                        "nome": r["nome"],
                        "rapm_saldo_gols": r["rapm_saldo_gols"],
                        "war_pts": round(float(r["rapm_saldo_gols"]) * 14.5, 1),
                        "jogos_titular": r["jogos_titular"],
                    })
        except sqlite3.OperationalError:
            elencos = {}

        # Próximos confrontos da rodada (prioriza agenda futura em BRT; fallback no SQLite)
        norm_to_clube = {}
        for clb_row in clubes:
            nome_clb = clb_row["clube"]
            import unicodedata
            s = unicodedata.normalize("NFKD", nome_clb.strip().lower())
            s = "".join(ch for ch in s if not unicodedata.combining(ch))
            norm_to_clube[s] = nome_clb

        jogos_futuros_brt = _obter_jogos_futuros_serie_a(norm_to_clube)
        if jogos_futuros_brt:
            jogos_sugeridos = [
                {
                    "id_partida": jf.get("id_partida"),
                    "data": jf.get("data") or "",
                    "data_br": jf.get("data_br") or "",
                    "horario": jf.get("horario_brt") or "",
                    "label_brt": jf.get("label_brt") or "",
                    "mandante": jf["mandante"],
                    "visitante": jf["visitante"],
                    "rodada": jf.get("rodada"),
                }
                for jf in jogos_futuros_brt[:10]
            ]
        else:
            jogos_sugeridos = [
                dict(r)
                for r in c.execute(
                    """
                    SELECT id_partida, data, COALESCE(horario, '') AS horario, mandante, visitante, rodada
                    FROM partidas
                    WHERE campeonato LIKE '%Série A%' AND ano = 2026
                    ORDER BY CASE WHEN gols_mandante IS NULL THEN 0 ELSE 1 END, data DESC
                    LIMIT 6;
                    """
                ).fetchall()
            ]

        # Suspensões automáticas detectadas por cartões (Série A 2026)
        suspensos_por_clube = {}
        for clb_row in clubes:
            cnome = clb_row["clube"]
            s_list = _detectar_suspensos_clube(c, cnome)
            if s_list:
                suspensos_por_clube[cnome] = s_list

        return jsonify({
            "sucesso": True,
            "clubes": clubes,
            "elencos_rapm": elencos,
            "suspensos_auto": suspensos_por_clube,
            "jogos_sugeridos": jogos_sugeridos,
        })
    finally:
        conn.close()


@oraculo_preditivo_bp.route("/api/oraculo-preditivo/simular-partida", methods=["POST"])
def simular_partida_api():
    dados = request.get_json(force=True, silent=True) or {}
    mandante = (dados.get("mandante") or "").strip()
    visitante = (dados.get("visitante") or "").strip()
    if not mandante or not visitante or mandante == visitante:
        return jsonify({"sucesso": False, "erro": "Selecione dois clubes distintos."}), 400

    desf_m_ids = [int(x) for x in (dados.get("desfalques_mandante") or []) if str(x).isdigit()]
    desf_v_ids = [int(x) for x in (dados.get("desfalques_visitante") or []) if str(x).isdigit()]

    try:
        from backend.motor_oraculo_preditivo import simular_partida_hibrida
    except ImportError:
        from motor_oraculo_preditivo import simular_partida_hibrida

    conn = _get_ro_db()
    c = conn.cursor()
    try:
        def _get_pi(clube):
            r = c.execute("SELECT * FROM clube_pi_ratings WHERE LOWER(clube) = LOWER(?)", (clube,)).fetchone()
            return dict(r) if r else {"pi_home": 0.0, "pi_away": 0.0, "pi_geral": 0.0, "incerteza_rd": 1.0}

        def _get_proc(clube):
            r = c.execute(
                """
                SELECT m.jogos, m.pontos, m.xg, m.xg_contra, m.xpts, m.field_tilt_pct, m.ppda
                FROM metrica_clube_avancada_2026 m
                JOIN dim_clube dc ON dc.clube_id = m.clube_id_canonico
                WHERE LOWER(dc.nome) = LOWER(?) LIMIT 1;
                """,
                (clube,),
            ).fetchone()
            return dict(r) if r else None

        def _get_econ(clube):
            r = c.execute("SELECT * FROM clube_contexto_economico WHERE LOWER(clube) = LOWER(?)", (clube,)).fetchone()
            return dict(r) if r else None

        def _get_desfalques(ids):
            if not ids:
                return []
            ph = ",".join("?" for _ in ids)
            try:
                return [
                    dict(r)
                    for r in c.execute(
                        f"SELECT id_jogador, nome, rapm_saldo_gols FROM atleta_rapm_scores WHERE id_jogador IN ({ph})",
                        ids,
                    ).fetchall()
                ]
            except sqlite3.OperationalError:
                return []

        dias_m = dados.get("dias_descanso_mandante")
        dias_v = dados.get("dias_descanso_visitante")
        dias_m = int(dias_m) if dias_m is not None else _ultimo_descanso_clube(c, mandante)
        dias_v = int(dias_v) if dias_v is not None else _ultimo_descanso_clube(c, visitante)

        econ_m = _get_econ(mandante)
        clima_prejogo = _obter_clima_open_meteo((econ_m or {}).get("cidade") or "")

        resultado = simular_partida_hibrida(
            mandante=mandante,
            visitante=visitante,
            pi_m=_get_pi(mandante),
            pi_v=_get_pi(visitante),
            proc_m=_get_proc(mandante),
            proc_v=_get_proc(visitante),
            econ_m=econ_m,
            econ_v=_get_econ(visitante),
            desfalques_m=_get_desfalques(desf_m_ids),
            desfalques_v=_get_desfalques(desf_v_ids),
            dias_descanso_m=dias_m,
            dias_descanso_v=dias_v,
            forma_m=_calcular_forma_recente_5(c, mandante),
            forma_v=_calcular_forma_recente_5(c, visitante),
            tecnico_m=_detectar_mudanca_tecnico(c, mandante),
            tecnico_v=_detectar_mudanca_tecnico(c, visitante),
            clima_prejogo=clima_prejogo,
        )
        resultado["suspensos_auto"] = {
            "mandante": _detectar_suspensos_clube(c, mandante),
            "visitante": _detectar_suspensos_clube(c, visitante),
        }
        return jsonify({"sucesso": True, **resultado})
    finally:
        conn.close()


_FUTUROS_CACHE = {"ts": 0.0, "jogos": []}


def _obter_jogos_futuros_serie_a(norm_to_clube: dict) -> list:
    """Busca jogos não finalizados da Série A 2026 no FotMob com cache em memória (1h) e fallback seguro."""
    import json
    import time
    import urllib.request

    agora = time.time()
    if _FUTUROS_CACHE["jogos"] and (agora - _FUTUROS_CACHE["ts"]) < 3600:
        return _FUTUROS_CACHE["jogos"]

    def _norm_local(nome):
        import unicodedata
        s = unicodedata.normalize("NFKD", (nome or "").strip().lower())
        s = "".join(ch for ch in s if not unicodedata.combining(ch))
        aliases = {
            "bragantino": "bragantino",
            "rb bragantino": "bragantino",
            "rc bragantino": "bragantino",
            "red bull bragantino": "bragantino",
            "athletico-pr": "athletico-pr",
            "athletico paranaense": "athletico-pr",
            "atletico-mg": "atletico-mg",
            "atletico mineiro": "atletico-mg",
            "vasco da gama": "vasco",
        }
        return aliases.get(s, s)

    try:
        from backend.motor_oraculo_preditivo import converter_utc_para_brt
    except ImportError:
        from motor_oraculo_preditivo import converter_utc_para_brt

    try:
        req = urllib.request.Request(
            "https://www.fotmob.com/api/data/leagues?id=268",
            headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.fotmob.com/"},
        )
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        all_matches = (payload.get("fixtures") or {}).get("allMatches") or []
        jogos = []
        for m in all_matches:
            st = m.get("status") or {}
            if st.get("finished") or st.get("cancelled"):
                continue
            hm = norm_to_clube.get(_norm_local((m.get("home") or {}).get("name")))
            aw = norm_to_clube.get(_norm_local((m.get("away") or {}).get("name")))
            if hm and aw and hm != aw:
                brt = converter_utc_para_brt(st.get("utcTime"))
                jogos.append({
                    "id_partida": m.get("id"),
                    "mandante": hm,
                    "visitante": aw,
                    "rodada": m.get("round"),
                    "data": brt["data_iso"],
                    "data_br": brt["data_br"],
                    "horario_brt": brt["horario"],
                    "label_brt": brt["label_brt"],
                })
        if jogos:
            _FUTUROS_CACHE["ts"] = agora
            _FUTUROS_CACHE["jogos"] = jogos
        return jogos
    except Exception:
        return list(_FUTUROS_CACHE["jogos"])


@oraculo_preditivo_bp.route("/api/oraculo-preditivo/simular-campeonato", methods=["GET", "POST"])
def simular_campeonato_api():
    palpites = {}
    if request.method == "POST":
        body = request.get_json(force=True, silent=True) or {}
        if isinstance(body.get("palpites"), dict):
            palpites = body["palpites"]
    try:
        from backend.motor_oraculo_preditivo import (
            simular_campeonato_monte_carlo,
            simular_partida_hibrida,
        )
        from backend.auth_bridge import vm_auth_request
        from backend.app import SECRET_KEY
    except ImportError:
        from motor_oraculo_preditivo import (
            simular_campeonato_monte_carlo,
            simular_partida_hibrida,
        )
        from auth_bridge import vm_auth_request
        from app import SECRET_KEY

    def _norm_clube(nome):
        import unicodedata
        s = unicodedata.normalize("NFKD", (nome or "").strip().lower())
        s = "".join(ch for ch in s if not unicodedata.combining(ch))
        aliases = {
            "bragantino": "bragantino",
            "rb bragantino": "bragantino",
            "rc bragantino": "bragantino",
            "red bull bragantino": "bragantino",
            "athletico-pr": "athletico-pr",
            "athletico paranaense": "athletico-pr",
            "atletico-mg": "atletico-mg",
            "atletico mineiro": "atletico-mg",
            "vasco da gama": "vasco",
        }
        return aliases.get(s, s)

    conn = _get_ro_db()
    c = conn.cursor()
    try:
        # Mapa base de metrica_clube_avancada_2026 com normalização de aliases (inclui RC/RB Bragantino)
        mc_by_norm = {}
        for mr in c.execute(
            """
            SELECT m.clube_id_canonico, COALESCE(dc.nome_exibicao, dc.nome, '') as nome,
                   m.jogos, m.vitorias, m.gols_pro, m.gols_contra, m.pontos,
                   m.xg, m.xg_contra, m.xpts, m.field_tilt_pct, m.ppda
            FROM metrica_clube_avancada_2026 m
            LEFT JOIN dim_clube dc ON m.clube_id_canonico = dc.clube_id;
            """
        ).fetchall():
            mc_by_norm[_norm_clube(mr["nome"])] = dict(mr)

        # Buscar métricas vivas da VM (rodada mais recente) quando disponíveis
        vm_by_norm = {}
        try:
            sc_code, sc_data = vm_auth_request("GET", "/internal/spatial/clubs/tactical", SECRET_KEY, timeout=4.0)
            if sc_code == 200 and isinstance(sc_data, dict):
                for item in sc_data.get("clubes") or []:
                    lm = item.get("live_metrics") or {}
                    if lm:
                        vm_by_norm[_norm_clube(item.get("clube_nome"))] = lm
        except Exception:
            pass

        pi_by_clube = {}
        for pr in c.execute("SELECT * FROM clube_pi_ratings").fetchall():
            pi_by_clube[_norm_clube(pr["clube"])] = dict(pr)

        rows = []
        norm_to_clube = {}
        econ_by_clube = {}
        proc_by_clube = {}
        for r in c.execute(
            """
            SELECT
                e.*,
                COALESCE(p.pi_geral, 0.0) as pi_geral
            FROM clube_contexto_economico e
            LEFT JOIN clube_pi_ratings p ON LOWER(p.clube) = LOWER(e.clube);
            """
        ).fetchall():
            d = dict(r)
            nk = _norm_clube(d["clube"])
            norm_to_clube[nk] = d["clube"]
            mc = mc_by_norm.get(nk) or {}
            vm = vm_by_norm.get(nk) or {}
            d["jogos"] = int(vm.get("jogos") or mc.get("jogos") or 0)
            d["pontos"] = int(vm.get("pontos") if vm.get("pontos") is not None else (mc.get("pontos") or 0))
            d["vitorias"] = int(vm.get("vitorias") if vm.get("vitorias") is not None else (mc.get("vitorias") or 0))
            d["gols_pro"] = int(vm.get("gols_pro") if vm.get("gols_pro") is not None else (mc.get("gols_pro") or 0))
            d["gols_contra"] = int(vm.get("gols_contra") if vm.get("gols_contra") is not None else (mc.get("gols_contra") or 0))
            d["saldo_gols"] = d["gols_pro"] - d["gols_contra"]
            d["xpts"] = float(vm.get("xpts") if vm.get("xpts") is not None else (mc.get("xpts") or 0.0))
            rows.append(d)
            econ_by_clube[d["clube"]] = d
            proc_by_clube[d["clube"]] = {
                "jogos": d["jogos"],
                "pontos": d["pontos"],
                "xg": float(vm.get("xg") if vm.get("xg") is not None else (mc.get("xg") or 0.0)),
                "xg_contra": float(vm.get("xg_contra") if vm.get("xg_contra") is not None else (mc.get("xg_contra") or 0.0)),
                "xpts": d["xpts"],
                "field_tilt_pct": float(vm.get("field_tilt_pct") if vm.get("field_tilt_pct") is not None else (mc.get("field_tilt_pct") or 50.0)),
                "ppda": float(vm.get("ppda") if vm.get("ppda") is not None else (mc.get("ppda") or 12.0)),
            }

        jogos_futuros_brutos = _obter_jogos_futuros_serie_a(norm_to_clube)
        jogos_futuros = []
        confrontos_rodada = []
        for jf in jogos_futuros_brutos:
            hm = jf["mandante"]
            aw = jf["visitante"]
            sim_p = simular_partida_hibrida(
                mandante=hm,
                visitante=aw,
                pi_m=pi_by_clube.get(_norm_clube(hm)) or {"pi_home": 0.0, "pi_away": 0.0, "pi_geral": 0.0, "incerteza_rd": 1.0},
                pi_v=pi_by_clube.get(_norm_clube(aw)) or {"pi_home": 0.0, "pi_away": 0.0, "pi_geral": 0.0, "incerteza_rd": 1.0},
                proc_m=proc_by_clube.get(hm),
                proc_v=proc_by_clube.get(aw),
                econ_m=econ_by_clube.get(hm),
                econ_v=econ_by_clube.get(aw),
                forma_m=_calcular_forma_recente_5(c, hm),
                forma_v=_calcular_forma_recente_5(c, aw),
            )
            chave = f"{hm}__{aw}"
            res_fixo = (palpites.get(chave) or "").strip().upper()
            jogos_futuros.append({
                "mandante": hm,
                "visitante": aw,
                "lambda_mandante": sim_p["lambda_mandante"],
                "lambda_visitante": sim_p["lambda_visitante"],
                "resultado_fixo": res_fixo if res_fixo in ("1", "X", "2") else None,
            })
            probs = sim_p["probabilidades"]
            confrontos_rodada.append({
                "chave": chave,
                "mandante": hm,
                "visitante": aw,
                "rodada": jf.get("rodada"),
                "data_br": jf.get("data_br") or "",
                "horario_brt": jf.get("horario_brt") or "",
                "prob_mandante": probs["prob_mandante"],
                "prob_empate": probs["prob_empate"],
                "prob_visitante": probs["prob_visitante"],
                "resultado_fixo": res_fixo if res_fixo in ("1", "X", "2") else None,
            })

        n_sim = 2500
        projecao = simular_campeonato_monte_carlo(rows, n_simulacoes=n_sim, jogos_futuros=jogos_futuros)
        return jsonify({
            "sucesso": True,
            "simulacoes": n_sim,
            "metodo": "dixon_coles_jogo_a_jogo" if jogos_futuros else "forca_discreta",
            "jogos_futuros_usados": len(jogos_futuros),
            "confrontos_rodada": confrontos_rodada,
            "projecao": projecao,
        })
    finally:
        conn.close()


@oraculo_preditivo_bp.route("/api/oraculo-preditivo/backtest", methods=["GET"])
def obter_backtest_oraculo():
    conn = _get_ro_db()
    c = conn.cursor()
    try:
        try:
            rows = [dict(r) for r in c.execute("SELECT * FROM oraculo_backtest_metrics ORDER BY rps ASC;").fetchall()]
        except sqlite3.OperationalError:
            rows = []
        return jsonify({"sucesso": True, "backtest": rows})
    finally:
        conn.close()
