/* Sons da página. Os efeitos são gerados pelo próprio navegador; os latidos vêm de latidos.js.
   O botão "Som" desliga tudo. Navegadores só liberam áudio depois de um toque ou clique. */
const Som = (() => {
  let ac = null, saida = null, ruidoBase = null, secador = null;
  let ligado = true, silencioAte = 0, latiuEm = -1e9, saudou = false, calaLatidoAte = 0;
  try { ligado = localStorage.getItem("som") !== "nao"; } catch (e) { /* armazenamento bloqueado */ }
  const amostras = {}, ultimos = {};

  function contexto() {
    if (!ac) {
      const Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return null;
      ac = new Contexto();
      // o compressor segura o volume quando vários sons se somam
      const limite = ac.createDynamicsCompressor();
      limite.threshold.value = -12; limite.knee.value = 10; limite.ratio.value = 5;
      saida = ac.createGain();
      saida.gain.value = ligado ? 1 : 0;
      saida.connect(limite).connect(ac.destination);
      ruidoBase = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = ruidoBase.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      for (const [nome, texto] of Object.entries(window.LATIDOS || {})) {
        const bytes = Uint8Array.from(atob(texto), c => c.charCodeAt(0));
        ac.decodeAudioData(bytes.buffer, b => { amostras[nome] = b; }, () => {});
      }
    }
    if (ac.state !== "running") ac.resume()?.catch(() => {});
    return ac;
  }

  /* ---------- Peças ---------- */
  function destino(pan) {
    if (!pan || !ac.createStereoPanner) return saida;
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-.85, Math.min(.85, pan));
    p.connect(saida);
    return p;
  }
  function envelope(t, ganho, dur, ataque = .002, pan) {
    const g = ac.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(ganho, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    g.connect(destino(pan));
    return g;
  }
  // ruído filtrado: base de estalos, chiados e sopros
  function estalo(t, freq, q, ganho, dur, ate, pan, ataque) {
    const fonte = ac.createBufferSource(), filtro = ac.createBiquadFilter();
    fonte.buffer = ruidoBase;
    filtro.type = "bandpass";
    filtro.frequency.setValueAtTime(freq, t);
    if (ate) filtro.frequency.exponentialRampToValueAtTime(ate, t + dur);
    filtro.Q.value = q;
    fonte.connect(filtro).connect(envelope(t, ganho, dur, ataque, pan));
    fonte.start(t, Math.random() * 1.4, dur + .05);
  }
  function tom(t, de, ate, dur, ganho, tipo = "sine", pan, ataque = .004) {
    const o = ac.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    o.connect(envelope(t, ganho, dur, ataque, pan));
    o.start(t);
    o.stop(t + dur + .05);
  }
  function amostra(t, nome, ganho, velocidade, pan) {
    if (!amostras[nome]) return;
    const fonte = ac.createBufferSource(), g = ac.createGain();
    fonte.buffer = amostras[nome];
    fonte.playbackRate.value = velocidade;
    g.gain.value = ganho;
    fonte.connect(g).connect(destino(pan));
    fonte.start(t);
  }

  /* ---------- Os sons ---------- */
  const sons = {
    // "clique" de adestramento: dois estalos secos
    clique(t) { estalo(t, 3100, 5, .9, .022); tom(t, 2300, 1500, .03, .18, "triangle"); estalo(t + .075, 2300, 6, .6, .026); },
    bolha(t) { tom(t, 320, 1050, .085, .3); tom(t + .09, 560, 1500, .06, .14); },
    splash(t) { estalo(t, 520, 1.1, .45, .34, 2900); tom(t + .05, 360, 900, .07, .18); tom(t + .14, 500, 1300, .06, .14); tom(t + .22, 420, 1100, .07, .1); },
    tesoura(t) { for (const k of [0, .13]) { estalo(t + k, 5200, 7, .55, .03); estalo(t + k + .045, 6800, 9, .7, .035); tom(t + k + .045, 4200, 3600, .05, .05, "triangle"); } },
    brilho(t) { tom(t, 1320, 1320, .4, .11); tom(t + .07, 1760, 1760, .4, .09); tom(t + .14, 2640, 2640, .45, .06); },
    tec(t) { estalo(t, 1900, 4, .9, .016); tom(t, 900, 300, .025, .2, "square"); },
    foto(t) { estalo(t, 1500, 1.6, .55, .05); tom(t, 190, 80, .06, .24); estalo(t + .1, 2700, 2.4, .42, .07); },
    brinquedo(t) { for (const k of [0, .2]) { tom(t + k, 850, 1750, .09, .09, "sawtooth"); tom(t + k + .09, 1750, 1000, .08, .07, "sawtooth"); } },
    pop(t) { tom(t, 600, 1400, .04, .2); estalo(t, 4000, 2, .25, .02); },
    miau(t) {
      const o = ac.createOscillator(), f = ac.createBiquadFilter();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(540, t);
      o.frequency.exponentialRampToValueAtTime(860, t + .13);
      o.frequency.exponentialRampToValueAtTime(440, t + .52);
      f.type = "bandpass"; f.Q.value = 2.6;
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(1900, t + .15);
      f.frequency.exponentialRampToValueAtTime(750, t + .52);
      o.connect(f).connect(envelope(t, .34, .54, .06));
      o.start(t);
      o.stop(t + .58);
    },

    /* entrada */
    latido(t, { quem = "duplo", tom: v = 1, pan } = {}) { amostra(t, quem, .34, v * (.97 + Math.random() * .06), pan); },
    // patinha no chão: só um toque fofo ao fundo, para o latido ser o protagonista
    passo(t, { pan, peso = 1, forca = 1 } = {}) {
      const f = forca * (.75 + Math.random() * .5);
      estalo(t, 360 / peso, 1, .65 * f, .06, 160 / peso, pan, .006);
      estalo(t + .002, 1000 / peso, 1.5, .2 * f, .04, 600 / peso, pan, .006);
    },
    pouso(t, { pan } = {}) { tom(t, 230, 95, .09, .09, "sine", pan); estalo(t, 800, 1.3, .25, .06, 320, pan, .006); },

    /* segunda tela: nota de caixinha de música a cada palavra, subindo */
    letra(t, { i = 0 } = {}) {
      const escala = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
      const f = escala[i % escala.length];
      tom(t, f, f, .55, .1, "sine", 0, .014);
      tom(t, f * 2.76, f * 2.76, .2, .022);
    },
    bolhas(t, { pan = 0, n = 1, ganho = .24 } = {}) {
      for (let k = 0; k < n; k++) {
        const q = t + k * (.045 + Math.random() * .05), f = 280 + Math.random() * 420;
        tom(q, f, f * (2.2 + Math.random()), .05 + Math.random() * .05, ganho * (.6 + Math.random() * .6), "sine", pan + (Math.random() - .5) * .6);
      }
    },

    /* lavagem: a esponja indo e vindo, com espuma */
    esfrega(t, { pan, ida } = {}) {
      estalo(t, ida ? 850 : 2200, .9, .5, .19, ida ? 2400 : 950, pan, .05);
      estalo(t + .01, 5400, 1.4, .1, .15, 4200, pan, .04);
    },
    // limpinho: o "nhec" de pelo limpo e um brilho
    limpinho(t) { tom(t, 900, 1900, .15, .07, "triangle"); tom(t + .17, 1250, 2500, .14, .06, "triangle"); sons.brilho(t + .32); },

    /* tosa e fotos */
    snip(t, { pan } = {}) {
      estalo(t, 5000, 4, 1.7, .035, 0, pan);
      estalo(t + .045, 6600, 5, 2.2, .045, 0, pan);
      tom(t + .045, 4300, 3500, .07, .1, "triangle", pan);
    },
    // foto passando no varal: o papel cortando o ar
    vira(t, { pan } = {}) {
      estalo(t, 650, .9, .55, .22, 3200, pan, .1);
      estalo(t + .18, 2500, 2.5, .34, .04, 0, pan);
    }
  };

  /* ---------- Tocar ---------- */
  // por um clique da própria pessoa
  function tocar(nome, opcoes) {
    if (!ligado || !sons[nome] || !contexto()) return;
    sons[nome](ac.currentTime + .01, opcoes);
  }

  // pela animação ou pela rolagem: só se o áudio já estiver liberado, e sem atropelar
  const INTERVALOS = { latido: 300, passo: 150, pouso: 220, letra: 75, bolhas: 85, esfrega: 165, limpinho: 2500, snip: 105, vira: 160, splash: 1600 };
  const pode = () => ligado && ac?.state === "running" && !document.hidden;
  function cena(nome, opcoes) {
    const agora = performance.now();
    if (!pode() || agora < silencioAte || agora - (ultimos[nome] ?? -1e9) < (INTERVALOS[nome] ?? 80)) return;
    if (nome === "latido" && agora < calaLatidoAte) return; // a turma já latiu no primeiro toque
    // enquanto alguém late, as patas se calam
    if (nome === "latido") latiuEm = agora;
    else if ((nome === "passo" || nome === "pouso") && agora - latiuEm < 650) return;
    ultimos[nome] = agora;
    sons[nome](ac.currentTime + .01, opcoes);
  }

  // o secador é contínuo: cada chamada sustenta o sopro e, sem novas chamadas, ele se apaga
  function vento(nivel) {
    if (!pode() || (!secador && nivel < .02)) return;
    if (!secador) {
      const ruido = ac.createBufferSource(), filtro = ac.createBiquadFilter(), motor = ac.createOscillator(), zumbido = ac.createGain(), g = ac.createGain();
      ruido.buffer = ruidoBase; ruido.loop = true;
      filtro.type = "lowpass";
      motor.type = "triangle"; motor.frequency.value = 185; zumbido.gain.value = .14;
      g.gain.value = 0;
      ruido.connect(filtro).connect(g);
      motor.connect(zumbido).connect(g);
      g.connect(saida);
      ruido.start(); motor.start();
      secador = { g, filtro };
    }
    const t = ac.currentTime;
    secador.g.gain.cancelScheduledValues(t);
    secador.g.gain.setTargetAtTime(nivel * .09, t, .1);
    secador.g.gain.setTargetAtTime(0, t + .15, .28);
    secador.filtro.frequency.setTargetAtTime(500 + nivel * 1100, t, .12);
  }

  /* ---------- Liberar o áudio, ligar e desligar ---------- */
  function liberar() {
    if (!ligado || !contexto()) return;
    // o iPhone só libera o áudio se algo tocar durante o próprio toque
    const mudo = ac.createBufferSource();
    mudo.buffer = ac.createBuffer(1, 1, 22050);
    mudo.connect(ac.destination);
    mudo.start();
  }

  /* Onde o navegador deixa, o áudio já começa ligado e a entrada toca sozinha. Onde não deixa,
     o primeiro clique ou toque libera, e a turma dá os três latidos que ficaram presos. */
  if (ligado) contexto();
  function saudar() {
    if (saudou || latiuEm > 0 || !pode()) return;
    saudou = true;
    calaLatidoAte = performance.now() + 8000;
    const t = ac.currentTime + .08;
    sons.latido(t, { quem: "cheio", tom: .9, pan: -.35 });
    sons.latido(t + .6, { quem: "fino", tom: 1.04, pan: .4 });
    sons.latido(t + 1.35, { quem: "duplo", tom: .96 });
  }
  function gesto(e) {
    if (!ligado || ac?.state === "running") return;
    // no cachorro já vem o latido dele, e no botão de som a pessoa pode estar desligando
    const semSaudacao = e.target.closest?.(".bicho, #som");
    liberar();
    ac?.resume()?.then(() => { if (semSaudacao) saudou = true; else setTimeout(saudar, 90); }).catch(() => {});
  }
  for (const nome of ["pointerdown", "pointerup", "touchend", "keydown"]) document.addEventListener(nome, gesto, { capture: true, passive: true });

  const botao = document.getElementById("som");
  function pintar() {
    botao.setAttribute("aria-pressed", ligado);
    botao.querySelector("span").textContent = ligado ? "Som ligado" : "Som desligado";
  }
  function escolher(comSom) {
    ligado = comSom;
    try { localStorage.setItem("som", ligado ? "sim" : "nao"); } catch (e) { /* segue sem guardar */ }
    if (saida) saida.gain.value = ligado ? 1 : 0;
    pintar();
    if (ligado) liberar();
  }
  botao.addEventListener("click", () => { escolher(!ligado); tocar("clique"); });
  pintar();
  document.addEventListener("click", e => {
    // ao saltar pelo menu, a página atravessa várias cenas de uma vez: elas passam caladas
    if (e.target.closest('a[href^="#"]')) silencioAte = performance.now() + 1400;
    const alvo = e.target.closest("[data-som]");
    if (alvo) tocar(alvo.dataset.som);
  });

  return { tocar, cena, vento };
})();
