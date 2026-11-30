from backend.app import app


def test_oraculo_preditivo_clubes_e_backtest():
    client = app.test_client()
    r = client.get("/api/oraculo-preditivo/clubes")
    assert r.status_code == 200
    d = r.get_json()
    assert d["sucesso"] is True
    assert len(d["clubes"]) == 20

    rb = client.get("/api/oraculo-preditivo/backtest")
    assert rb.status_code == 200
    db = rb.get_json()
    assert db["sucesso"] is True
    assert len(db["backtest"]) == 2
    # Oráculo Híbrido deve ter RPS menor que Baseline
    hyb = next(x for x in db["backtest"] if "Híbrido" in x["modelo"])
    base = next(x for x in db["backtest"] if "Baseline" in x["modelo"])
    assert hyb["rps"] < base["rps"]


def test_oraculo_simular_partida_monotonicidade():
    client = app.test_client()
    # 1. Sem desfalques
    r1 = client.post(
        "/api/oraculo-preditivo/simular-partida",
        json={"mandante": "Flamengo", "visitante": "Palmeiras", "dias_descanso_mandante": 4, "dias_descanso_visitante": 4},
    )
    assert r1.status_code == 200
    d1 = r1.get_json()
    p1 = d1["probabilidades"]
    assert abs((p1["prob_mandante"] + p1["prob_empate"] + p1["prob_visitante"]) - 100.0) <= 0.3
    assert "contexto_dinamico" in d1
    assert "forma_mandante" in d1["contexto_dinamico"]
    assert "suspensos_auto" in d1

    # 2. Com desfalque de alto RAPM no mandante (Arrascaeta ID 8)
    r2 = client.post(
        "/api/oraculo-preditivo/simular-partida",
        json={
            "mandante": "Flamengo",
            "visitante": "Palmeiras",
            "desfalques_mandante": [8],
            "dias_descanso_mandante": 4,
            "dias_descanso_visitante": 4,
        },
    )
    assert r2.status_code == 200
    d2 = r2.get_json()
    assert d2["probabilidades"]["prob_mandante"] < p1["prob_mandante"]

    # 3. Vantagem de descanso favorece mandante
    r3 = client.post(
        "/api/oraculo-preditivo/simular-partida",
        json={"mandante": "Flamengo", "visitante": "Palmeiras", "dias_descanso_mandante": 7, "dias_descanso_visitante": 2},
    )
    assert r3.status_code == 200
    d3 = r3.get_json()
    assert d3["probabilidades"]["prob_mandante"] > p1["prob_mandante"]


def test_oraculo_simular_campeonato_monte_carlo():
    client = app.test_client()
    r = client.get("/api/oraculo-preditivo/simular-campeonato")
    assert r.status_code == 200
    d = r.get_json()
    assert d["sucesso"] is True
    assert len(d["projecao"]) == 20
    assert abs(sum(x["prob_titulo_pct"] for x in d["projecao"]) - 100.0) <= 2.5


def test_monte_carlo_jogo_a_jogo_soma_zero_e_criterio_cbf():
    from backend.motor_oraculo_preditivo import simular_campeonato_monte_carlo

    # Com 6 clubes, Z-4 = posições 3..6 (pos > 2). Time C lidera com 50 pts;
    # Time B (41 pts, 12V) enfrenta Time A (44 pts, 11V) pela 2ª vaga fora do Z-4.
    clubes = [
        {"clube": "Time C", "jogos": 37, "pontos": 50, "vitorias": 15, "gols_pro": 50, "gols_contra": 30, "saldo_gols": 20},
        {"clube": "Time A", "jogos": 37, "pontos": 44, "vitorias": 11, "gols_pro": 38, "gols_contra": 42, "saldo_gols": -4},
        {"clube": "Time B", "jogos": 37, "pontos": 41, "vitorias": 12, "gols_pro": 40, "gols_contra": 42, "saldo_gols": -2},
        {"clube": "Time D", "jogos": 37, "pontos": 35, "vitorias": 9, "gols_pro": 30, "gols_contra": 45, "saldo_gols": -15},
        {"clube": "Time E", "jogos": 37, "pontos": 25, "vitorias": 6, "gols_pro": 25, "gols_contra": 50, "saldo_gols": -25},
        {"clube": "Time F", "jogos": 37, "pontos": 20, "gols_pro": 20, "gols_contra": 60, "saldo_gols": -40, "vitorias": 5},
    ]
    jogos_futuros = [
        {"mandante": "Time B", "visitante": "Time A", "lambda_mandante": 3.4, "lambda_visitante": 0.35},
    ]
    res = simular_campeonato_monte_carlo(clubes, n_simulacoes=400, total_rodadas=38, jogos_futuros=jogos_futuros)
    by_name = {x["clube"]: x for x in res}
    assert by_name["Time B"]["pontos_projetados"] > by_name["Time A"]["pontos_projetados"] - 0.5
    assert by_name["Time B"]["prob_z4_pct"] < by_name["Time A"]["prob_z4_pct"]


def test_converter_utc_para_brt_virada_de_dia():
    from backend.motor_oraculo_preditivo import converter_utc_para_brt

    res = converter_utc_para_brt("2026-12-03T00:30:00Z")
    assert res["data_iso"] == "2026-12-02"
    assert res["data_br"] == "02/12"
    assert res["horario"] == "21:30"
    assert res["label_brt"] == "02/12 às 21:30 BRT"

    res_tarde = converter_utc_para_brt("2026-12-02T19:00:00Z")
    assert res_tarde["data_iso"] == "2026-12-02"
    assert res_tarde["horario"] == "16:00"

    assert converter_utc_para_brt("")["horario"] == ""
    assert converter_utc_para_brt("data-invalida")["horario"] == ""


def test_simulador_interativo_rodada_e_comparar_percentis():
    client = app.test_client()

    # 1. Simulador interativo POST com palpite fixo
    r_win = client.post(
        "/api/oraculo-preditivo/simular-campeonato",
        json={"palpites": {"Grêmio__Mirassol": "1"}},
    )
    assert r_win.status_code == 200
    d_win = r_win.get_json()
    assert d_win["sucesso"] is True
    by_c_win = {x["clube"]: x for x in d_win["projecao"]}

    r_loss = client.post(
        "/api/oraculo-preditivo/simular-campeonato",
        json={"palpites": {"Grêmio__Mirassol": "2"}},
    )
    assert r_loss.status_code == 200
    by_c_loss = {x["clube"]: x for x in r_loss.get_json()["projecao"]}
    if d_win.get("jogos_futuros_usados", 0) > 0:
        assert by_c_win["Grêmio"]["prob_z4_pct"] < by_c_loss["Grêmio"]["prob_z4_pct"]

    # 2. Comparador 1x1 & Percentis por Posição
    r_at = client.get("/api/metricas-avancadas/econometria/atletas?limite=2")
    assert r_at.status_code == 200
    rk = r_at.get_json().get("ranking") or []
    assert len(rk) >= 2
    r_cmp = client.get(
        f"/api/metricas-avancadas/econometria/comparar-percentis?atleta_a={rk[0]['atleta_id_canonico']}&atleta_b={rk[1]['atleta_id_canonico']}"
    )
    assert r_cmp.status_code == 200
    d_cmp = r_cmp.get_json()
    assert d_cmp["sucesso"] is True
    assert len(d_cmp["metricas"]) == 10
    assert 1 <= d_cmp["metricas"][0]["percentil_a"] <= 99
