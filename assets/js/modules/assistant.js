/* AI Assistant — a rule-based analyst that answers over the live dataset.
 * No network calls: it interprets intent and composes answers from MP.data,
 * so it works fully offline. Swap in a real LLM by replacing answer(). */
(function (global) {
  "use strict";
  const MP = global.MP;
  const { fmt, el } = MP.utils;

  const SUGGESTIONS = [
    "How is the market today?",
    "Tell me about NVDA",
    "Top gainers",
    "Any opportunities?",
    "What's risky right now?",
    "Compare AAPL and MSFT",
  ];

  MP.registerModule({
    id: "assistant",
    title: "AI Assistant",
    icon: "🤖",
    subtitle:
      "Ask about the market, a ticker, sentiment, opportunities or risk. Answers are generated from the dashboard data.",
    render(root, ctx) {
      const log = el("div", { class: "chat-log" });
      const input = el("input", {
        class: "field",
        placeholder: "Ask about the market or a ticker…",
        autocomplete: "off",
      });
      const sendBtn = el("button", { class: "btn", text: "Send" });

      function push(role, html) {
        const m = el("div", { class: "msg " + role, html: html });
        log.appendChild(m);
        log.scrollTop = log.scrollHeight;
      }
      function ask(q) {
        if (!q.trim()) return;
        push("user", MP.utils.esc(q));
        input.value = "";
        // Small delay to feel responsive.
        setTimeout(() => push("bot", answer(q, ctx)), 120);
      }

      sendBtn.addEventListener("click", () => ask(input.value));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") ask(input.value);
      });

      const sugg = el(
        "div",
        { class: "suggestions" },
        SUGGESTIONS.map((s) =>
          el("span", { class: "chip", text: s, onclick: () => ask(s) }),
        ),
      );

      const card = el("div", { class: "card" }, [
        el("div", { class: "chat" }, [
          log,
          el("div", { class: "chat-input" }, [input, sendBtn]),
        ]),
        sugg,
      ]);
      root.appendChild(card);

      // Greeting + optional preset query from ?q= (used by the detail drawer).
      const senti = MP.data.marketSentiment();
      push(
        "bot",
        "Hi 👋 I'm your Market Pulse assistant. The tape currently reads <b>" +
          senti.label +
          "</b>. Ask me about a ticker, the market mood, opportunities or risks.",
      );
      const m = location.hash.match(/[?&]q=([^&]+)/);
      if (m) {
        try {
          ask(decodeURIComponent(m[1]));
        } catch (e) {}
      }
      setTimeout(() => input.focus(), 50);
    },
  });

  /* ---- Intent engine --------------------------------------------------- */
  function tickersIn(q) {
    const up = q.toUpperCase();
    return MP.data
      .getStocks()
      .filter(
        (s) =>
          new RegExp("\\b" + s.symbol + "\\b").test(up) ||
          up.includes(s.name.toUpperCase().split(" ")[0]),
      )
      .map((s) => s.symbol);
  }
  function link(sym) {
    return "<b>" + sym + "</b>";
  }

  function stockBlurb(sym) {
    const s = MP.data.getStock(sym);
    if (!s) return "I don't track " + sym + ".";
    const senti = MP.data.tickerSentiment().find((t) => t.symbol === sym);
    const dir = s.changePct >= 0 ? "up" : "down";
    let out =
      link(s.symbol) +
      " (" +
      s.name +
      ") is trading at <b>" +
      fmt.money(s.price) +
      "</b>, " +
      dir +
      ' <span class="' +
      fmt.cls(s.changePct) +
      '">' +
      fmt.pct(s.changePct) +
      "</span> today. ";
    out +=
      "It's a " +
      s.sector +
      " name with a market cap of $" +
      fmt.compact(s.mktCap) +
      ", ";
    out +=
      s.pe > 0
        ? "a P/E of " +
          fmt.num(s.pe, 1) +
          " and a beta of " +
          fmt.num(s.beta, 2) +
          ". "
        : "no positive earnings (P/E n/a) and a beta of " +
          fmt.num(s.beta, 2) +
          ". ";
    if (senti)
      out +=
        'News sentiment is <span class="' +
        fmt.cls(senti.score) +
        '">' +
        (senti.score > 0.15
          ? "positive"
          : senti.score < -0.15
            ? "negative"
            : "mixed") +
        "</span> across " +
        senti.mentions +
        " recent mention" +
        (senti.mentions > 1 ? "s" : "") +
        ". ";
    const risk = MP.data.risks().find((r) => r.symbol === sym);
    if (risk && risk.level >= 2)
      out += "⚠️ Risk flags: " + risk.flags.join(", ") + ".";
    return out;
  }

  // Questions are matched on their words with simple plurals folded to the
  // singular ("gainers" -> "gainer", "opportunities" -> "opportunity"), so a
  // rule written for one form answers the other too.
  const KEEP_S = new Set(["news", "this", "was", "has", "does", "its", "plus"]);
  function stem(w) {
    if (w.length <= 3 || KEEP_S.has(w)) return w;
    if (/ies$/.test(w)) return w.slice(0, -3) + "y";
    if (/(ss|us|is)$/.test(w)) return w;
    if (/(sses|xes|ches|shes)$/.test(w)) return w.slice(0, -2);
    if (/s$/.test(w)) return w.slice(0, -1);
    return w;
  }
  function normalize(q) {
    return q.toLowerCase().replace(/[a-z]+/g, stem);
  }

  // A question asking what to sell, short or avoid. MarketPulse never gives
  // picks (CLAUDE.md "Never"), so these get riskRadar() with no tickers before
  // any other intent, even when a ticker is named. "sell-off" is a market
  // word, not a request, so it doesn't count.
  const ASKS_TO_AVOID =
    /\b(sell(?!-?offs?\b)|sells|selling|avoid\w*|stay(?:ing)? away|steer(?:ing)? clear|dump\w*|short(?:ing)?\b(?!-)|get out of|bail on|ditch)/;

  // A question asking what to buy or hold, or for picks or ideas: these get
  // opportunityRadar() with no tickers, as above. "buyback" doesn't count.
  const ASKS_FOR_PICK =
    /\b(buy|buys|buying|picks?|ideas?|recommend\w*|should i (?:invest|own|hold|get|add))\b/;

  const NO_PICKS =
    "MarketPulse doesn't give picks or tell you what to buy, sell or hold.<br><br>";
  const MOCK_NOTE =
    '<br><span class="mini-note">Illustrative mock data, not live prices. Not investment advice.</span>';

  // What the Opportunity Radar ranks and by which signals; names no stocks.
  function opportunityRadar() {
    const tracked = MP.data.getStocks().length;
    const shown = MP.data.opportunities().length;
    return (
      'What the <a href="#/opportunity">Opportunity Radar</a> does: it ranks the ' +
      shown +
      " of the " +
      tracked +
      " tracked stocks with the highest Opportunity Score, by these signals:<br>" +
      "• <b>Momentum</b>: today's % move, weighted 0.5<br>" +
      "• <b>Valuation</b>: P/E against 30 (lower scores higher; no positive earnings counts as −0.5), weighted 2.0<br>" +
      "• <b>News sentiment</b>: the tone of recent headlines, −1 to 1, weighted 1.5<br>" +
      "Its tags say which signals were strong (up over 1.5% today, P/E under 24, news sentiment over 0.4, mega-cap). " +
      "The ranking is arithmetic on those inputs, not a recommendation." +
      MOCK_NOTE
    );
  }

  // What the Risk Radar flags and how each signal adds to a risk level
  // (the points are data.js risks()'s); names no stocks.
  function riskRadar() {
    const flagged = MP.data.risks();
    const high = flagged.filter((r) => r.level >= 3).length;
    return (
      'What the <a href="#/risk">Risk Radar</a> does: it flags ' +
      flagged.length +
      " of the " +
      MP.data.getStocks().length +
      " tracked stocks (" +
      high +
      " at High) by these signals, each adding points to a risk level:<br>" +
      "• <b>Beta</b>: 1.6 or higher +2, 1.25 to 1.6 +1<br>" +
      "• <b>Earnings / valuation</b>: no positive earnings +2, P/E over 55 +1<br>" +
      "• <b>Today's move</b>: down 1.5% or more +1<br>" +
      "• <b>News sentiment</b>: −0.4 or lower +1<br>" +
      "High is 3 points or more, Moderate 2, Low 1. The flags describe what the numbers show; they don't say what to sell or avoid." +
      MOCK_NOTE
    );
  }

  // The line under the ranked Opportunity Scores (smoke-checked in tests/).
  const SCORES_NOTE = "Illustrative mock data, not a pick or advice.";

  const FALLBACK = "I'm not sure how to answer that yet";

  function answer(q, ctx) {
    const ql = q.toLowerCase();
    const qn = normalize(q);
    const syms = tickersIn(q);

    // Sell / avoid questions: say no picks, describe the Risk Radar.
    if (ASKS_TO_AVOID.test(ql)) return NO_PICKS + riskRadar();
    // Buy / pick questions: say no picks, describe the Opportunity Radar.
    if (ASKS_FOR_PICK.test(ql)) return NO_PICKS + opportunityRadar();

    // Compare two tickers
    if (/\b(compare|vs\.?|versus)\b/.test(ql) && syms.length >= 2) {
      const [a, b] = syms;
      const sa = MP.data.getStock(a),
        sb = MP.data.getStock(b);
      const rows = [
        ["Price", fmt.money(sa.price), fmt.money(sb.price)],
        ["Change", fmt.pct(sa.changePct), fmt.pct(sb.changePct)],
        ["Mkt Cap", "$" + fmt.compact(sa.mktCap), "$" + fmt.compact(sb.mktCap)],
        [
          "P/E",
          sa.pe > 0 ? fmt.num(sa.pe, 1) : "n/a",
          sb.pe > 0 ? fmt.num(sb.pe, 1) : "n/a",
        ],
        ["Beta", fmt.num(sa.beta, 2), fmt.num(sb.beta, 2)],
      ];
      let t = "<b>" + a + "</b> vs <b>" + b + "</b>:<br>";
      t +=
        '<table style="width:100%;margin-top:6px;font-size:12.5px">' +
        rows
          .map(
            (r) =>
              '<tr><td style="color:var(--muted);padding:2px 8px 2px 0">' +
              r[0] +
              '</td><td style="font-family:var(--mono)">' +
              r[1] +
              '</td><td style="font-family:var(--mono)">' +
              r[2] +
              "</td></tr>",
          )
          .join("") +
        "</table>";
      const winner = sa.changePct >= sb.changePct ? a : b;
      t += "Today, " + link(winner) + " has the stronger session.";
      return t;
    }

    // Single ticker deep-dive
    if (
      (syms.length &&
        /\b(about|tell me|what|how|info|price|doing|look)\b/.test(ql)) ||
      (syms.length === 1 && q.trim().split(/\s+/).length <= 3)
    ) {
      return syms.map(stockBlurb).join("<br><br>");
    }

    // Gainers / losers
    if (
      /\b(gainer|winner|top mover|biggest mover|up the most|best perform\w*|leading|leader)\b/.test(
        qn,
      )
    ) {
      const g = [...MP.data.getStocks()]
        .sort((a, b) => b.changePct - a.changePct)
        .slice(0, 5);
      return (
        "Top gainers today: " +
        g.map((s) => link(s.symbol) + " " + fmt.pct(s.changePct)).join(", ") +
        "."
      );
    }
    if (/\b(loser|laggard|down the most|worst|falling|decliner)\b/.test(qn)) {
      const l = [...MP.data.getStocks()]
        .sort((a, b) => a.changePct - b.changePct)
        .slice(0, 5);
      return (
        "Biggest laggards today: " +
        l.map((s) => link(s.symbol) + " " + fmt.pct(s.changePct)).join(", ") +
        "."
      );
    }
    // Opportunities: what the Opportunity Radar ranks, no tickers.
    if (/\bopportunit\w*/.test(qn)) return NO_PICKS + opportunityRadar();
    // Momentum / value: the Radar's scores as data, each with its signal
    // points (buy / sell / pick questions were answered above).
    if (/\b(undervalu\w*|cheap\w*|momentum)\b/.test(qn)) {
      const ops = MP.data.opportunities().slice(0, 4);
      return (
        "Highest Opportunity Scores on the Radar right now (ranked by momentum, valuation and news sentiment):<br>" +
        ops
          .map(
            (o, i) =>
              i +
              1 +
              ". " +
              link(o.symbol) +
              " score " +
              fmt.num(o.score, 2) +
              " = momentum " +
              fmt.signed(o.parts.momentum) +
              ", valuation " +
              fmt.signed(o.parts.valuation) +
              ", sentiment " +
              fmt.signed(o.parts.sentiment),
          )
          .join("<br>") +
        "<br>" +
        SCORES_NOTE
      );
    }
    // Risk: what the Risk Radar flags and how, no tickers.
    if (
      /\b(risk\w*|danger\w*|volatil\w*|fragil\w*|overvalu\w*|expensive)/.test(
        qn,
      )
    )
      return riskRadar();
    // Market overview / mood
    if (
      /\b(market|overview|today|mood|how are thing|how is it|indic\w*|index)\b/.test(
        qn,
      )
    ) {
      const ex = MP.data.executiveSummary();
      return (
        ex.headline +
        "<br><br>" +
        ex.bullets
          .slice(0, 3)
          .map((b) => "• " + b)
          .join("<br>")
      );
    }
    // Sentiment
    if (/\b(sentiment|fear|greed|mood|bullish|bearish)\b/.test(qn)) {
      const s = MP.data.marketSentiment();
      const top = MP.data
        .tickerSentiment()
        .slice(0, 3)
        .map((t) => t.symbol + " (" + fmt.signed(t.score) + ")")
        .join(", ");
      return (
        "Overall sentiment reads <b>" +
        s.label +
        '</b> at <span class="' +
        fmt.cls(s.score) +
        '">' +
        fmt.signed(s.score) +
        "</span>, blended from news tone, breadth and volatility. Most positive buzz: " +
        top +
        "."
      );
    }
    // News
    if (/\b(news|headline|happening|story)\b/.test(qn)) {
      let news = MP.data.getNews();
      if (syms.length)
        news = news.filter((n) => n.tickers.some((t) => syms.includes(t)));
      news = news.slice(0, 4);
      if (!news.length)
        return "No recent headlines for " + (syms.join(", ") || "that") + ".";
      return (
        "Latest headlines:<br>" +
        news
          .map(
            (n) =>
              "• " +
              n.headline +
              ' <span class="mini-note">(' +
              n.source +
              ", " +
              fmt.ago(n.minutesAgo) +
              ")</span>",
          )
          .join("<br>")
      );
    }
    // Themes
    if (/\b(theme|sector|ai|semi|cloud|energy|fintech|health\w*)\b/.test(qn)) {
      const themes = MP.data
        .getThemes()
        .slice()
        .sort((a, b) => b.changePct - a.changePct);
      return (
        "Theme performance today:<br>" +
        themes
          .slice(0, 5)
          .map(
            (t) =>
              link(t.name) +
              ' <span class="' +
              fmt.cls(t.changePct) +
              '">' +
              fmt.pct(t.changePct) +
              "</span>",
          )
          .join("<br>")
      );
    }
    // Watchlist
    if (/\b(watchlist|my list|tracking|watching)\b/.test(qn)) {
      const wl = MP.watchlist.list();
      if (!wl.length)
        return "Your watchlist is empty. Add names from any detail panel or the Watchlist tab.";
      const rows = wl.map((s) => MP.data.getStock(s)).filter(Boolean);
      const avg = rows.reduce((a, s) => a + s.changePct, 0) / rows.length;
      return (
        "You're tracking " +
        rows
          .map((s) => link(s.symbol) + " " + fmt.pct(s.changePct))
          .join(", ") +
        '. Average move: <span class="' +
        fmt.cls(avg) +
        '">' +
        fmt.pct(avg) +
        "</span>."
      );
    }
    if (/\b(hi|hello|hey|help|what can you)\b/.test(qn)) {
      return 'I can help with:<br>• A ticker — "Tell me about NVDA"<br>• The market — "How is the market?"<br>• "Sentiment", "Opportunities", "What\'s risky?"<br>• "Top gainers", "Compare AAPL and MSFT", "News on TSLA"';
    }
    // Fallback: if a ticker was mentioned, describe it; else help.
    if (syms.length) return syms.map(stockBlurb).join("<br><br>");
    return (
      FALLBACK +
      ", but I can talk about tickers, market mood, sentiment, opportunities, risk, news and themes. Try one of the suggestions below."
    );
  }

  MP.assistant = { SUGGESTIONS, FALLBACK, SCORES_NOTE, answer };
})(typeof window !== "undefined" ? window : this);
