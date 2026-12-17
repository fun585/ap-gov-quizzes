"use strict";

const LEVELS = [
  { id: "red", label: "Don’t know" },
  { id: "blue", label: "Need more info" },
  { id: "yellow", label: "Kind of know" },
  { id: "green", label: "Know it" },
];
const TOPICS = SECTIONS.flatMap((s) => s.topics.map((t) => ({ ...t, quiz: s.quiz })));
const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
const quizById = Object.fromEntries(QUIZZES.map((q) => [q.id, q]));
const app = document.getElementById("app");

/* ---------- Small helpers ---------- */

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

/* Replace the whole page. Skips empty parts and opens up lists, the same way h() does. */
function show(...kids) {
  app.replaceChildren(...kids.flat().filter((x) => x != null && x !== false));
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* Saved in this browser only. */
function load(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off */ } }

let colors = load("apgov-levels");
let best = load("apgov-best");

const levelOf = (id) => colors[id] || topicById[id].level;
function setLevel(id, level) {
  if (level === topicById[id].level) delete colors[id];
  else colors[id] = level;
  save("apgov-levels", colors);
}

const backLink = () => {
  const a = h("a", { class: "lback", href: "#quizzes" });
  a.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>All quizzes';
  return a;
};

/* ---------- Quizzes ---------- */

function questionsFor(quiz) {
  if (quiz.guide) return GUIDE_QUESTIONS;
  if (quiz.level) return QUESTIONS.filter((q) => levelOf(q.topic) === quiz.level);
  if (quiz.test) return QUESTIONS;
  return QUESTIONS.filter((q) => topicById[q.topic].quiz === quiz.id);
}
const sizeOf = (quiz) => Math.min(quiz.take || Infinity, questionsFor(quiz).length);

/* Pick at random, but use as many different topics as possible before repeating one. */
function pickQuestions(quiz) {
  const seen = new Set(), first = [], extra = [];
  for (const q of shuffle(questionsFor(quiz))) {
    (seen.has(q.topic) ? extra : first).push(q);
    seen.add(q.topic);
  }
  return shuffle([...first, ...extra].slice(0, sizeOf(quiz)));
}

/* Quizzes you have started, so leaving to check the guide doesn't lose your place. */
const runs = {};

function newRun(quiz, list) {
  const picked = list || pickQuestions(quiz);
  return (runs[quiz.id] = {
    quiz,
    at: 0,
    done: false,
    retry: Boolean(list),
    items: picked.map((q) => ({ q, options: shuffle(q.answers), answer: null })),
  });
}
const isRight = (item) => item.answer === item.q.answers[0];

function drawHome() {
  const card = (quiz) => {
    const n = sizeOf(quiz), run = runs[quiz.id], score = best[quiz.id];
    const going = run && !run.done && run.items.some((i) => i.answer);
    return h(n ? "a" : "div", { class: n ? "studyset" : "studyset none", href: n ? "#quiz-" + quiz.id : null },
      h("b", {}, quiz.name),
      h("span", {}, n ? quiz.note : "Nothing left in this one. Nice."),
      n > 0 && h("div", { class: "foot" },
        h("span", { class: "chip" }, `${n} questions`),
        going && h("span", { class: "chip" }, "In progress"),
        score && h("span", { class: "chip ok" }, `Best ${score.right}/${score.total}`)));
  };
  const colorCard = (quiz) => {
    const topics = topicsIn(quiz.level).length, score = best[quiz.id];
    return h("div", { class: topics ? "studyset colorset" : "studyset colorset none", "data-level": quiz.level },
      h("b", {}, quiz.name),
      h("span", {}, topics ? quiz.note : "Nothing is this color right now"),
      h("div", { class: "foot" },
        h("span", { class: "chip" }, topics === 1 ? "1 topic" : `${topics} topics`),
        score && h("span", { class: "chip ok" }, `Best ${score.right}/${score.total}`)),
      topics > 0 && h("div", { class: "two" },
        h("a", { class: "btn ghost", href: "#look-" + quiz.level, "aria-label": "Look over " + quiz.name }, "Look over"),
        h("a", { class: "btn", href: "#quiz-" + quiz.id, "aria-label": "Mini test on " + quiz.name }, "Mini test")));
  };
  const group = (id, draw = card) => h("div", { class: "studysets " + id }, QUIZZES.filter((q) => q.group === id).map(draw));
  const test = QUIZZES.find((q) => q.test), score = best[test.id];

  show(
    h("div", { class: "head" },
      h("h1", { tabindex: "-1" }, "AP Gov practice quizzes"),
      h("p", { class: "lead" }, "Multiple choice for the first semester exam, Units 1, 4 and 5. You’ll see why each answer is right as you go.")),
    h("div", { class: "studylabel", style: "margin-top:0" }, "By color"),
    group("color", colorCard),
    h("div", { class: "studylabel" }, "By topic"),
    group("topic"),
    h("div", { class: "studylabel" }, "When you’re ready"),
    h("a", { class: "lstart", href: "#quiz-" + test.id },
      h("span", {}, h("b", {}, test.name), test.note + ".", score && ` Best so far: ${score.right}/${score.total}.`),
      h("span", { class: "go" }, "Start")),
    Object.keys(best).length > 0 && h("p", { class: "studyclear" }, h("button", {
      type: "button",
      onclick() {
        if (!confirm("Clear all of your best scores?")) return;
        best = {};
        save("apgov-best", best);
        drawHome();
      },
    }, "Clear my scores")));
}

function drawQuiz(quiz, focus) {
  const run = runs[quiz.id] || newRun(quiz);
  if (!run.items.length) { location.hash = "#quizzes"; return; }
  if (run.done) return drawScore(run, focus);

  const item = run.items[run.at], { q } = item, total = run.items.length;
  const last = run.at + 1 === total, shown = !quiz.test && item.answer;
  const step = (to) => { run.at = to; drawQuiz(quiz, true); };
  const finish = () => { run.done = true; drawQuiz(quiz, true); };
  const left = run.items.filter((i) => !i.answer).length;

  const options = item.options.map((text, i) => {
    const right = shown && text === q.answers[0], wrong = shown && text === item.answer && !right;
    const picked = quiz.test && text === item.answer;
    return h("button", {
      class: "lopt" + (right ? " right" : "") + (wrong ? " wrong" : "") + (picked ? " picked" : ""),
      type: "button", disabled: Boolean(shown), "aria-pressed": quiz.test ? String(picked) : null,
      onclick() { item.answer = text; drawQuiz(quiz); focusNext(); },
    }, h("kbd", {}, "ABCD"[i]), h("span", {}, text),
      right && h("small", {}, item.answer === text ? "Correct" : "Right answer"),
      wrong && h("small", {}, "Your answer"));
  });

  const next = quiz.test
    ? [
        run.at > 0 && h("button", { class: "btn ghost", type: "button", onclick() { step(run.at - 1); } }, "Back"),
        last
          ? h("button", {
              class: "btn next", type: "button",
              onclick() { if (!left || confirm(`You left ${left} blank. Turn it in anyway?`)) finish(); },
            }, "Turn in the test")
          : h("button", { class: "btn next", type: "button", onclick() { step(run.at + 1); } }, item.answer ? "Next question" : "Skip for now"),
      ]
    : [shown && h("button", { class: "btn next", type: "button", onclick() { last ? finish() : step(run.at + 1); } }, last ? "See your score" : "Next question")];

  const answered = run.items.filter((i) => i.answer), right = answered.filter(isRight).length;
  const side = quiz.test
    ? h("div", { class: "panel lside" },
        h("h2", {}, left ? `${left} left to answer` : "All answered"),
        h("div", { class: "nums" }, run.items.map((i, n) => h("button", {
          type: "button", class: i.answer ? "done" : "", "aria-current": n === run.at ? "true" : null,
          "aria-label": `Question ${n + 1}, ${i.answer ? "answered" : "blank"}`, onclick() { step(n); },
        }, String(n + 1)))),
        h("button", { class: "btn ghost", type: "button", onclick: restart }, "Start over"))
    : h("div", { class: "panel lside" },
        h("h2", {}, "So far"),
        h("div", { class: "pclist" },
          h("div", {}, h("span", {}, "Right"), h("span", { class: "ok" }, String(right))),
          h("div", {}, h("span", {}, "Missed"), h("span", { class: "bad" }, String(answered.length - right))),
          h("div", {}, h("span", {}, "Left"), h("span", {}, String(left)))),
        h("button", { class: "btn ghost", type: "button", onclick: restart }, "Start over"),
        quiz.level && topicsIn(quiz.level).length > 0 && h("a", { class: "btn ghost", href: "#look-" + quiz.level }, "Look over these topics"));

  function restart() {
    if (answered.length && !confirm("Start this quiz over with new questions?")) return;
    newRun(quiz);
    drawQuiz(quiz, true);
  }

  show(
    h("div", { class: "head" }, backLink(), h("h1", {}, quiz.name)),
    h("div", { class: "lgrid" },
      h("div", { class: "panel lcard" },
        h("div", { class: "lmeta" }, h("span", { class: "muted" }, `Question ${run.at + 1} of ${total}`),
          shown && h("a", { class: "chip", href: "#topic-" + q.topic }, "Look it up: " + topicById[q.topic].term)),
        h("div", { class: "bar" }, h("i", { style: `width:${((run.at + (shown ? 1 : 0)) / total) * 100}%` })),
        h("h2", { class: "lq", tabindex: "-1" }, q.q),
        h("div", { class: "lmc" }, options),
        h("div", { "aria-live": "polite" }, shown && h("div", { class: "lfb " + (isRight(item) ? "ok" : "bad") },
          h("b", {}, isRight(item) ? "Correct" : "Not quite"), q.why)),
        h("div", { class: "lnext" }, next)),
      side));
  if (focus) { window.scrollTo(0, 0); app.querySelector(".lq").focus({ preventScroll: true }); }
}

function focusNext() {
  const b = app.querySelector(".next");
  if (!b) return;
  b.focus({ preventScroll: true });
  b.scrollIntoView({ block: "nearest" });
}

function drawScore(run, focus) {
  const { quiz } = run, total = run.items.length;
  const missed = run.items.filter((i) => !isRight(i)), right = total - missed.length;
  const old = best[quiz.id];
  if (!run.retry && (!old || right / total > old.right / old.total)) {
    best[quiz.id] = { right, total };
    save("apgov-best", best);
  }
  const topics = [...new Set(missed.map((i) => i.q.topic))].filter((id) => levelOf(id) !== "red");
  const mark = h("button", {
    class: "btn ghost", type: "button",
    onclick() { topics.forEach((id) => setLevel(id, "red")); mark.textContent = "Added to red"; mark.disabled = true; },
  }, "Add missed topics to red");

  show(
    h("div", { class: "head" }, backLink(), h("h1", {}, quiz.name)),
    h("div", { class: "panel studydone" },
      h("h2", { tabindex: "-1" }, `${right} out of ${total}`),
      h("p", { class: "muted" }, missed.length ? `That’s ${Math.round((right / total) * 100)}%. Go over the ones you missed, then try them again.` : "You got every one right."),
      h("div", { class: "row" },
        missed.length > 0 && h("button", { class: "btn", type: "button", onclick() { newRun(quiz, shuffle(missed.map((i) => i.q))); drawQuiz(quiz, true); } }, "Retry the ones I missed"),
        h("button", { class: missed.length ? "btn ghost" : "btn", type: "button", onclick() { newRun(quiz); drawQuiz(quiz, true); } }, "Take it again"),
        topics.length > 0 && mark)),
    missed.length > 0 && h("div", { class: "studylabel" }, "What you missed"),
    missed.map((i) => h("div", { class: "panel miss" },
      h("h3", {}, i.q.q),
      h("p", {}, "Your answer: ", h("span", { class: "bad" }, i.answer || "left blank")),
      h("p", {}, "Right answer: ", h("span", { class: "ok" }, i.q.answers[0])),
      h("p", {}, i.q.why, " ", h("a", { class: "link", href: "#topic-" + i.q.topic }, "Look it up")))));
  if (focus) { window.scrollTo(0, 0); app.querySelector("h2").focus({ preventScroll: true }); }
}

/* Keys: A-D or 1-4 to answer, left and right arrows to flip through a color's topics.
   Enter presses the next button, which already has focus. */
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest("input, select")) return;
  const flip = { ArrowLeft: ".flipback", ArrowRight: ".flipnext" }[e.key];
  if (flip) app.querySelector(flip)?.click();
  const n = "abcd".indexOf(e.key.toLowerCase()), i = n >= 0 ? n : "1234".indexOf(e.key);
  const option = i >= 0 && e.key.length === 1 && app.querySelectorAll(".lopt")[i];
  if (option && !option.disabled) option.click();
});

/* ---------- Look over one color, one topic at a time ---------- */

const topicsIn = (level) => TOPICS.filter((t) => levelOf(t.id) === level);
const looks = {};

/* Changing a topic's color doesn't pull it out from under you. The list updates next time you open the page. */
function openLook(quiz) {
  const ids = topicsIn(quiz.level).map((t) => t.id), old = looks[quiz.id];
  const here = old && old.at + 1 < old.ids.length ? ids.indexOf(old.ids[old.at]) : 0;
  looks[quiz.id] = { ids, at: Math.max(here, 0) };
  drawLook(quiz);
}

function drawLook(quiz, focus) {
  const look = looks[quiz.id], total = look.ids.length;
  const head = h("div", { class: "head" }, backLink(), h("h1", {}, quiz.name));
  if (!total) {
    show(head, h("p", { class: "lead" }, "Nothing is this color right now. You can change a topic’s color in the ", h("a", { class: "link", href: "#guide" }, "study guide"), "."));
    return;
  }
  const t = topicById[look.ids[look.at]], last = look.at + 1 === total;
  const step = (to) => { look.at = to; drawLook(quiz, true); };
  const test = (cls) => sizeOf(quiz) > 0 && h("a", { class: cls, href: "#quiz-" + quiz.id }, "Take the mini test");

  show(head,
    h("div", { class: "lgrid" },
      h("div", { class: "panel lcard", "data-level": levelOf(t.id) },
        h("div", { class: "lmeta" }, h("span", { class: "muted" }, `Topic ${look.at + 1} of ${total}`),
          h("span", { class: "chip" }, SECTIONS.find((s) => s.topics.some((x) => x.id === t.id)).name)),
        h("div", { class: "bar" }, h("i", { style: `width:${((look.at + 1) / total) * 100}%` })),
        h("h2", { class: "lq term", tabindex: "-1" }, h("ins", {}, t.term)),
        h("p", { class: "short" }, t.short),
        t.more && moreBox(t),
        h("div", { class: "know", role: "group", "aria-label": "How well do you know it now?" },
          h("p", { class: "muted" }, "How well do you know it now?"),
          h("div", { class: "lchips" }, LEVELS.map((l) => h("button", {
            class: "lchip", type: "button", "data-level": l.id, "aria-pressed": String(levelOf(t.id) === l.id),
            onclick() { setLevel(t.id, l.id); drawLook(quiz); },
          }, l.label)))),
        h("div", { class: "lnext" },
          look.at > 0 && h("button", { class: "btn ghost flipback", type: "button", onclick() { step(look.at - 1); } }, "Back"),
          last ? test("btn") : h("button", { class: "btn flipnext", type: "button", onclick() { step(look.at + 1); } }, "Next topic"))),
      h("div", { class: "panel lside" },
        h("h2", {}, `All ${total} topics`),
        h("div", { class: "looklist" }, look.ids.map((id, n) => h("button", {
          type: "button", "data-level": levelOf(id), "aria-current": n === look.at ? "true" : null, onclick() { step(n); },
        }, topicById[id].term))),
        test("btn ghost"))));
  if (focus) { window.scrollTo(0, 0); app.querySelector(".lq").focus({ preventScroll: true }); }
}

/* ---------- Study guide ---------- */

const filter = { levels: new Set(), text: "" };

function moreBox(topic) {
  return h("div", { class: "more" }, topic.more.map((item) => {
    if (item.table) {
      const [head, ...rows] = item.table;
      return h("div", { class: "lscroll" }, h("table", { class: "ltbl" },
        h("thead", {}, h("tr", {}, head.map((c) => h("th", { scope: "col" }, c)))),
        h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c, i) => (i ? h("td", {}, c) : h("th", { scope: "row" }, c))))))));
    }
    return h("p", {}, h("b", {}, item[0]), item[1] ? " " + item[1] : "");
  }));
}

function drawGuide(openId) {
  if (openId) { filter.levels.clear(); filter.text = ""; }
  const rows = [], blocks = [], units = [];

  const search = h("input", {
    class: "lin", type: "search", placeholder: "Search the guide", "aria-label": "Search the guide", value: filter.text,
    oninput() { filter.text = search.value.trim().toLowerCase(); apply(); },
  });
  const chips = LEVELS.map((l) => {
    const el = h("button", {
      class: "lchip", type: "button", "data-level": l.id, "aria-pressed": String(filter.levels.has(l.id)),
      onclick() {
        if (!filter.levels.delete(l.id)) filter.levels.add(l.id);
        el.setAttribute("aria-pressed", String(filter.levels.has(l.id)));
        apply();
      },
    });
    return el;
  });
  const count = () => LEVELS.forEach((l, i) => {
    chips[i].textContent = `${l.label} (${TOPICS.filter((t) => levelOf(t.id) === l.id).length})`;
  });

  const list = h("div");
  for (const s of SECTIONS) {
    if (!units.length || units[units.length - 1].name !== s.unit) {
      units.push({ name: s.unit, el: h("h2", { class: "gunit" }, s.unit), blocks: [] });
      list.append(units[units.length - 1].el);
    }
    const mine = s.topics.map((t) => {
      const pick = h("select", {
        class: "level", "aria-label": "How well you know " + t.term,
        onchange() { setLevel(t.id, pick.value); el.dataset.level = pick.value; count(); },
      }, LEVELS.map((l) => h("option", { value: l.id, selected: l.id === levelOf(t.id) }, l.label)));
      const el = h("div", { id: "topic-" + t.id, "data-level": levelOf(t.id) },
        h("dt", {}, h("ins", {}, t.term), pick),
        h("dd", {}, t.short, t.more && h("details", { open: t.id === openId }, h("summary", {}, "More detail"), moreBox(t))));
      const row = { t, el, text: (t.term + " " + t.short + " " + JSON.stringify(t.more || "")).toLowerCase() };
      rows.push(row);
      return row;
    });
    const block = { el: h("div", { class: "panel lnote" }, h("h3", {}, s.name), h("dl", { class: "lterms" }, mine.map((r) => r.el))), rows: mine };
    blocks.push(block);
    units[units.length - 1].blocks.push(block);
    list.append(block.el);
  }
  const empty = h("p", { class: "lead", style: "margin-top:24px" }, "Nothing matches. Try a different word or turn off a color.");

  function apply() {
    for (const r of rows) r.el.hidden = !((!filter.levels.size || filter.levels.has(levelOf(r.t.id))) && r.text.includes(filter.text));
    for (const b of blocks) b.el.hidden = b.rows.every((r) => r.el.hidden);
    for (const u of units) u.el.hidden = u.blocks.every((b) => b.el.hidden);
    empty.hidden = rows.some((r) => !r.el.hidden);
  }

  show(
    h("div", { class: "head" },
      h("h1", { tabindex: "-1" }, "Study guide"),
      h("p", { class: "lead" }, "Colors show how well you know each topic. Change one when you learn it and it moves to that color’s section.")),
    search, h("div", { class: "lchips", role: "group", "aria-label": "Show only these colors" }, chips), list, empty);
  count();
  apply();
  if (openId) document.getElementById("topic-" + openId).scrollIntoView();
}

/* ---------- Pages ---------- */

const nav = document.getElementById("nav");
nav.append(
  h("div", { class: "label" }, "Look over by color"),
  ...QUIZZES.filter((q) => q.level).map((q) => h("a", { class: "sub dot", href: "#look-" + q.level, "data-level": q.level }, q.name)),
  h("div", { class: "label" }, "Practice quizzes"),
  ...QUIZZES.filter((q) => !q.level).map((q) => h("a", { class: "sub", href: "#quiz-" + q.id }, q.name)));

function go() {
  const hash = location.hash.slice(1);
  const quiz = hash.startsWith("quiz-") && quizById[hash.slice(5)];
  const look = hash.startsWith("look-") && QUIZZES.find((q) => q.level === hash.slice(5));
  const topic = hash.startsWith("topic-") && topicById[hash.slice(6)];
  const page = look || (quiz && quiz.level) ? "#look-" + (look || quiz).level : quiz ? "#" + hash : topic || hash === "guide" ? "#guide" : "#quizzes";
  for (const a of nav.querySelectorAll("a")) {
    const on = a.getAttribute("href") === page;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  if (!topic) window.scrollTo(0, 0);
  if (quiz) drawQuiz(quiz);
  else if (look) openLook(look);
  else if (page === "#guide") drawGuide(topic ? topic.id : null);
  else drawHome();
}
window.addEventListener("hashchange", go);
go();
