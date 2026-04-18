/* ═══ THEME ═══ */
     const SWATCHES = [
        { h: 220, n: "Cobalt" },
        { h: 258, n: "Violet" },
        { h: 160, n: "Emerald" },
        { h: 0, n: "Rose" },
        { h: 35, n: "Amber" },
        { h: 196, n: "Cyan" },
        { h: 310, n: "Fuchsia" },
        { h: 90, n: "Lime" },
        { h: 16, n: "Coral" },
        { h: 270, n: "Purple" },
        { h: 140, n: "Sage" },
        { h: 45, n: "Gold" },
      ];

      let hue = +(localStorage.getItem("opus_hue") ?? 220);
      let light = localStorage.getItem("opus_theme") === "light";

      function applyTheme() {
        document.documentElement.style.setProperty("--hue", hue);
        document.documentElement.dataset.theme = light ? "light" : "dark";
        document.getElementById("mtog").checked = light;
        document.getElementById("hslider").value = hue;
        document
          .querySelectorAll(".orb")
          .forEach(
            (o, i) => (o.style.background = `hsl(${hue + i * 50},70%,52%)`),
          );
        localStorage.setItem("opus_hue", hue);
        localStorage.setItem("opus_theme", light ? "light" : "dark");
        buildSwatches();
      }

      function buildSwatches() {
        const g = document.getElementById("swatches");
        g.innerHTML = "";
        SWATCHES.forEach((c) => {
          const s = document.createElement("div");
          s.className = "sw" + (c.h === hue ? " on" : "");
          s.style.background = `hsl(${c.h},70%,60%)`;
          s.title = c.n;
          s.onclick = () => {
            hue = c.h;
            applyTheme();
          };
          g.appendChild(s);
        });
      }

      function toggleMode() {
        light = !light;
        applyTheme();
      }

      document.getElementById("hslider").addEventListener("input", (e) => {
        hue = +e.target.value;
        applyTheme();
      });

      function togglePanel() {
        document.getElementById("t-panel").classList.toggle("open");
      }

      document.addEventListener("click", (e) => {
        const p = document.getElementById("t-panel");
        const b = document.getElementById("theme-btn");
        if (
          p.classList.contains("open") &&
          !p.contains(e.target) &&
          e.target !== b
        )
          p.classList.remove("open");
      });

      /* date/greeting */
      function updateGreet(name) {
        const h = new Date().getHours();
        const g =
          h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
        document.getElementById("greet-h").innerHTML =
          `${g}, <em>${name}</em>.`;
        const now = new Date();
        const d = now.toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        });
        document.getElementById("greet-date").innerHTML = d.replace(
          ", ",
          "<br/>",
        );
      }

      /* ═══ DB ═══ */
      let db;
      function openDB() {
        return new Promise((res, rej) => {
          const r = indexedDB.open("opus_db", 1);
          r.onupgradeneeded = (e) => {
            const d = e.target.result;
            if (!d.objectStoreNames.contains("users"))
              d.createObjectStore("users", { keyPath: "username" });
            if (!d.objectStoreNames.contains("tasks")) {
              const s = d.createObjectStore("tasks", {
                keyPath: "id",
                autoIncrement: true,
              });
              s.createIndex("owner", "owner", { unique: false });
            }
          };
          r.onsuccess = (e) => {
            db = e.target.result;
            res();
          };
          r.onerror = (e) => rej(e.target.error);
        });
      }

      const stor = (s, m = "readonly") => db.transaction(s, m).objectStore(s);
      const dbg = (s, k) =>
        new Promise((r, j) => {
          const q = stor(s).get(k);
          q.onsuccess = () => r(q.result);
          q.onerror = j;
        });
      const dbp = (s, o) =>
        new Promise((r, j) => {
          const q = stor(s, "readwrite").put(o);
          q.onsuccess = () => r(q.result);
          q.onerror = j;
        });
      const dbd = (s, k) =>
        new Promise((r, j) => {
          const q = stor(s, "readwrite").delete(k);
          q.onsuccess = r;
          q.onerror = j;
        });
      const dbidx = (s, i, v) =>
        new Promise((r, j) => {
          const q = stor(s).index(i).getAll(v);
          q.onsuccess = () => r(q.result);
          q.onerror = j;
        });

      /* ═══ AUTH ═══ */
      let me = null;

      function amsg(txt, type = "err") {
        const el = document.getElementById("amsg");
        el.textContent = txt;
        el.className = "auth-msg " + type;
      }

      function hash(s) {
        let h = 5381;
        for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
        return String(h >>> 0);
      }

      async function login() {
        const u = document.getElementById("lu").value.trim();
        const p = document.getElementById("lp").value;
        if (!u || !p) {
          amsg("Please fill in all fields.");
          return;
        }
        const user = await dbg("users", u);
        if (!user) {
          amsg("Account not found. Please register.");
          return;
        }
        if (user.password !== hash(p)) {
          amsg("Incorrect password.");
          return;
        }
        amsg("");
        enter(u);
      }

      async function register() {
        const u = document.getElementById("ru").value.trim();
        const p = document.getElementById("rp").value;
        const c = document.getElementById("rc").value;
        if (!u || !p || !c) {
          amsg("Please fill in all fields.");
          return;
        }
        if (u.length < 3) {
          amsg("Username must be 3+ characters.");
          return;
        }
        if (p.length < 6) {
          amsg("Password must be 6+ characters.");
          return;
        }
        if (p !== c) {
          amsg("Passwords do not match.");
          return;
        }
        if (await dbg("users", u)) {
          amsg("Username already taken.");
          return;
        }
        await dbp("users", { username: u, password: hash(p) });
        amsg("Account created! Signing in…", "ok");
        setTimeout(() => enter(u), 600);
      }

      function enter(username) {
        me = username;
        sessionStorage.setItem("opus_user", username);
        document.getElementById("uname").textContent = username;
        document.getElementById("uav").textContent = username[0].toUpperCase();
        document.getElementById("login-screen").classList.remove("active");
        document.getElementById("app-screen").classList.add("active");
        updateGreet(username);
        render();
      }

      function logout() {
        me = null;
        sessionStorage.removeItem("opus_user");
        cf = "all";
        document.getElementById("app-screen").classList.remove("active");
        document.getElementById("login-screen").classList.add("active");
        document.getElementById("lu").value = "";
        document.getElementById("lp").value = "";
        amsg("");
      }

      /* ═══ TASKS ═══ */
      let cf = "all";

      async function addTask() {
        const inp = document.getElementById("task-input");
        const t = inp.value.trim();
        if (!t) {
          inp.focus();
          return;
        }
        await dbp("tasks", {
          owner: me,
          title: t,
          priority: document.getElementById("tprio").value,
          category: document.getElementById("tcat").value,
          done: false,
          createdAt: Date.now(),
        });
        inp.value = "";
        inp.focus();
        render();
      }

      async function toggle(id) {
        const s = db.transaction("tasks", "readwrite").objectStore("tasks");
        const t = await new Promise((r, j) => {
          const q = s.get(id);
          q.onsuccess = () => r(q.result);
          q.onerror = j;
        });
        t.done = !t.done;
        await new Promise((r, j) => {
          const q = s.put(t);
          q.onsuccess = r;
          q.onerror = j;
        });
        render();
      }

      async function del(id) {
        await dbd("tasks", id);
        render();
      }

      async function clearDone() {
        const tasks = await dbidx("tasks", "owner", me);
        await Promise.all(
          tasks.filter((t) => t.done).map((t) => dbd("tasks", t.id)),
        );
        render();
      }

      function setFilter(f, btn) {
        cf = f;
        document
          .querySelectorAll(".nav")
          .forEach((b) => b.classList.remove("on"));
        btn.classList.add("on");
        render();
      }

      function filt(tasks) {
        switch (cf) {
          case "active":
            return tasks.filter((t) => !t.done);
          case "done":
            return tasks.filter((t) => t.done);
          case "high":
            return tasks.filter((t) => t.priority === "high");
          case "med":
            return tasks.filter((t) => t.priority === "med");
          case "low":
            return tasks.filter((t) => t.priority === "low");
          default:
            return tasks;
        }
      }

      async function render() {
        const all = (await dbidx("tasks", "owner", me)).sort((a, b) => {
          if (a.done !== b.done) return a.done ? 1 : -1;
          const po = { high: 0, med: 1, low: 2 };
          return (
            (po[a.priority] ?? 1) - (po[b.priority] ?? 1) ||
            b.createdAt - a.createdAt
          );
        });

        const total = all.length;
        const done = all.filter((t) => t.done);
        const active = all.filter((t) => !t.done);

        // badges
        document.getElementById("nb-all").textContent = total;
        document.getElementById("nb-active").textContent = active.length;
        document.getElementById("nb-done").textContent = done.length;
        document.getElementById("nb-high").textContent = all.filter(
          (t) => t.priority === "high",
        ).length;
        document.getElementById("nb-med").textContent = all.filter(
          (t) => t.priority === "med",
        ).length;
        document.getElementById("nb-low").textContent = all.filter(
          (t) => t.priority === "low",
        ).length;

        // progress
        const pct = total ? Math.round((done.length / total) * 100) : 0;
        document.getElementById("pc-pct").textContent = pct + "%";
        document.getElementById("pfill").style.width = pct + "%";
        document.getElementById("pc-total").textContent = total;
        document.getElementById("pc-rem").textContent = active.length;

        // greeting sub
        document.getElementById("greet-sub").textContent =
          active.length === 0
            ? total === 0
              ? "Add your first task below."
              : "All tasks complete — well done!"
            : `${active.length} task${active.length !== 1 ? "s" : ""} remaining.`;

        // render list
        const list = document.getElementById("task-list");
        list.innerHTML = "";

        const vis = filt(all);
        if (!vis.length) {
          list.innerHTML = `
      <div class="empty">
        <span class="empty-ico">${cf === "done" ? "●" : "◎"}</span>
        <h3>${cf === "done" ? "No completed tasks yet." : cf === "active" ? "Nothing active." : "No tasks here."}</h3>
        <p>${cf === "all" ? "Use the field above to get started." : ""}</p>
      </div>`;
          return;
        }

        const va = vis.filter((t) => !t.done);
        const vd = vis.filter((t) => t.done);

        if (va.length) {
          const hdr = document.createElement("div");
          hdr.className = "sec-hdr";
          hdr.innerHTML = "<span>Active</span><hr/>";
          const ul = document.createElement("div");
          ul.className = "t-list";
          va.forEach((t) => ul.appendChild(mkTask(t)));
          list.appendChild(hdr);
          list.appendChild(ul);
        }
        if (vd.length) {
          const hdr = document.createElement("div");
          hdr.className = "sec-hdr";
          hdr.style.marginTop = "1.2rem";
          hdr.innerHTML = "<span>Completed</span><hr/>";
          const ul = document.createElement("div");
          ul.className = "t-list";
          ul.style.marginTop = ".4rem";
          vd.forEach((t) => ul.appendChild(mkTask(t)));
          list.appendChild(hdr);
          list.appendChild(ul);
        }
      }

      function mkTask(t) {
        const el = document.createElement("div");
        el.className = "ti" + (t.done ? " done" : "");
        el.dataset.p = t.priority;
        const date = new Date(t.createdAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
        const pl =
          { high: "High", med: "Medium", low: "Low" }[t.priority] ?? t.priority;
        el.innerHTML = `
    <button class="cb" onclick="toggle(${t.id})" title="${t.done ? "Mark incomplete" : "Mark complete"}">
      <svg class="cbsv" width="11" height="9" viewBox="0 0 11 9" fill="none">
        <path d="M1 4.5L4 7.5L10 1" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
    <div class="ti-body">
      <div class="ti-title">${esc(t.title)}</div>
      <div class="chips">
        <span class="chip p${t.priority[0]}">${pl}</span>
        ${t.category ? `<span class="chip cat">${esc(t.category)}</span>` : ""}
        <span class="chip dt">${date}</span>
      </div>
    </div>
    <button class="ti-del" onclick="del(${t.id})" title="Delete">
      <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
        <path d="M1 1L10 10M10 1L1 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    </button>`;
        return el;
      }

      function esc(s) {
        return s
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      }

      /* tabs */
      document.querySelectorAll(".tab").forEach((btn) => {
        btn.addEventListener("click", () => {
          document
            .querySelectorAll(".tab")
            .forEach((b) => b.classList.remove("on"));
          btn.classList.add("on");
          document.getElementById("amsg").textContent = "";
          const t = btn.dataset.tab;
          document.getElementById("tab-login").style.display =
            t === "login" ? "" : "none";
          document.getElementById("tab-register").style.display =
            t === "register" ? "" : "none";
        });
      });

      /* init */
     applyTheme();
      openDB()
        .then(() => {
          const s = sessionStorage.getItem("opus_user");
          if (s) enter(s);
        })
     .catch(console.error);