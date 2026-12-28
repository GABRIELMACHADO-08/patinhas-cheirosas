/* Ajudantes, partículas, botões, cuidados e fotos. A abertura fica em abertura.js e as
   transições de rolagem em transicoes.js. */
const Patinhas = (() => {
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  const acaso = (a, b) => a + Math.random() * (b - a);

  /* ---------- Partículas: bolhas e corações ---------- */
  function particulas(x, y, { tipo = "gota", n = 12, alcance = 100, tamanho = [8, 26], subida = 60 } = {}) {
    if (calmo) return;
    for (let i = 0; i < n; i++) {
      const g = document.createElement("i"), t = acaso(...tamanho);
      const ang = Math.random() * Math.PI * 2, d = acaso(alcance * .35, alcance);
      const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d * .7;
      g.className = tipo;
      g.style.cssText = `width:${t}px;height:${t}px;left:${x - t / 2}px;top:${y - t / 2}px`;
      document.body.append(g);
      g.animate([
        { transform: "scale(.2)", opacity: 1 },
        { transform: `translate(${dx}px, ${dy - subida * .5}px) scale(1) rotate(${acaso(-20, 20)}deg)`, opacity: 1, offset: .6 },
        { transform: `translate(${dx * 1.15}px, ${dy - subida}px) scale(1.25)`, opacity: 0 }
      ], { duration: acaso(650, 1200), easing: "cubic-bezier(.15,.7,.3,1)" }).onfinish = () => g.remove();
    }
  }

  /* ---------- Botões: preenchimento, ímã e bolhas ---------- */
  document.querySelectorAll(".btn").forEach(b => {
    b.addEventListener("pointerenter", e => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--x", e.clientX - r.left + "px");
      b.style.setProperty("--y", e.clientY - r.top + "px");
    });
    if (calmo) return;
    b.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const r = b.getBoundingClientRect();
      b.style.translate = `${(e.clientX - r.left - r.width / 2) * .14}px ${(e.clientY - r.top - r.height / 2) * .24}px`;
    });
    b.addEventListener("pointerleave", () => { b.style.translate = ""; });
  });
  document.addEventListener("click", e => {
    const alvo = e.target.closest(".btn, .opcoes button, .polaroid");
    if (!alvo || alvo.closest("dialog")) return;
    const r = alvo.getBoundingClientRect();
    particulas(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
  });

  /* ---------- Cuidados: lupa sobre uma foto de verdade ---------- */
  const CUIDADOS = {
    banho: { alvo: [48, 21], lupa: [79, 12], zoom: 1.7, nome: "banho e tosa", efeito: "<b></b>".repeat(9) },
    higienica: { alvo: [45, 72], lupa: [20, 84], zoom: 2.2, nome: "tosa higiênica", efeito: '<svg viewBox="0 0 48 48"><g class="t1"><path d="M14 34L40 8M14 34a6 6 0 1 1-8 8 6 6 0 0 1 8-8z"/></g><g class="t2"><path d="M34 34L8 8M34 34a6 6 0 1 0 8 8 6 6 0 0 0-8-8z"/></g></svg>' },
    hidratacao: { alvo: [58, 67], lupa: [19, 46], zoom: 2.1, nome: "hidratação", efeito: "<em></em>".repeat(6) },
    unha: { alvo: [63.5, 91.5], lupa: [82, 68], zoom: 2.5, nome: "corte de unha", efeito: "" },
    ouvido: { alvo: [70, 24], lupa: [79, 49], zoom: 2.5, nome: "limpeza de ouvido", efeito: "" }
  };
  const quadro = document.getElementById("quadro");
  const lupa = quadro.querySelector(".lupa"), ponto = quadro.querySelector(".ponto"), linha = quadro.querySelector("line");
  const efeito = quadro.querySelector(".efeito"), cta = document.getElementById("cta-cuidado");
  const descricao = document.getElementById("descricao");
  const opcoes = [...document.querySelectorAll(".opcoes button")];
  let atual = "banho";

  function mirar() {
    const c = CUIDADOS[atual], W = quadro.clientWidth, H = quadro.clientHeight;
    if (!W) return;
    const d = W * (W < 340 ? .45 : .38), [ax, ay] = c.alvo, [lx, ly] = c.lupa;
    lupa.style.width = lupa.style.height = d + "px";
    lupa.style.left = lx / 100 * W - d / 2 + "px";
    lupa.style.top = ly / 100 * H - d / 2 + "px";
    lupa.style.backgroundSize = `${W * c.zoom}px ${H * c.zoom}px`;
    lupa.style.backgroundPosition = `${d / 2 - ax / 100 * W * c.zoom}px ${d / 2 - ay / 100 * H * c.zoom}px`;
    ponto.style.left = ax + "%";
    ponto.style.top = ay + "%";
    linha.setAttribute("x1", ax / 100 * W);
    linha.setAttribute("y1", ay / 100 * H);
    linha.setAttribute("x2", lx / 100 * W);
    linha.setAttribute("y2", ly / 100 * H);
  }
  function escolher(chave) {
    atual = chave;
    const c = CUIDADOS[chave];
    quadro.dataset.cuidado = chave;
    efeito.innerHTML = c.efeito;
    opcoes.forEach(o => o.setAttribute("aria-pressed", o.dataset.cuidado === chave));
    descricao.textContent = opcoes.find(o => o.dataset.cuidado === chave).querySelector("span").textContent;
    cta.querySelector("span").textContent = "Perguntar sobre " + c.nome;
    cta.href = "https://wa.me/5551998441026?text=" + encodeURIComponent("Olá! Quero saber sobre " + c.nome + ".");
    mirar();
  }
  opcoes.forEach(b => b.addEventListener("click", () => escolher(b.dataset.cuidado)));
  new ResizeObserver(mirar).observe(quadro);
  escolher("banho");

  /* ---------- Foto ampliada ---------- */
  const ampliada = document.getElementById("ampliada");
  document.querySelectorAll("button.polaroid").forEach(p => p.addEventListener("click", () => {
    const img = p.querySelector("img");
    const grande = ampliada.querySelector("img");
    grande.src = img.src;
    grande.alt = img.alt;
    ampliada.querySelector("figcaption").textContent = p.querySelector("span").textContent;
    ampliada.showModal();
  }));
  ampliada.addEventListener("click", e => { if (e.target === ampliada || e.target.closest("[data-fechar]")) ampliada.close(); });

  return { calmo, limitar, acaso, particulas };
})();
