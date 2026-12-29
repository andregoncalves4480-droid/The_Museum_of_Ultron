import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./services/api";
import {
  createNotificationTracker,
  updateStaffNotifications,
  updateVisitorNotifications,
} from "./services/notificationTracker.mjs";
import { navigation, navigationGroups, resources } from "./config/resources";
import { ThemeProvider } from "./context/ThemeContext";
import { ThemeContext } from "./context/theme";
import { GuidePage, QRPointPage } from "./pages/public/visitor/GuidePage";
import {
  LoginPage,
  RegisterPage,
  QRLoginPage,
  ForgotPasswordPage,
  PasswordRecoveryPage,
  RegistrationConfirmationPage,
} from "./pages/public/auth";
import { ProfilePage } from "./pages/user";
import {
  DashboardPage,
  SatisfactionPage,
  MuseumPage,
  AccountsPage,
  MessagesPage,
} from "./pages/admin";
import { resourcePages } from "./pages/staff/resourcePages";
import "./styles/AppShell.css";
import "./styles/Common.css";
import "./styles/Responsive.css";
import Eyebrow from "./components/common/Eyebrow";
import { UltronSaving } from "./components/common/UltronSaving";

function EmailConfirmation({ token, onDone }) {
  const [state, setState] = useState("A confirmar o novo email…");
  useEffect(() => {
    let active = true;
    api("/users/confirm-email", { method: "POST", body: { token } })
      .then((data) => {
        if (active) setState(data.mensagem);
      })
      .catch((error) => {
        if (active) setState(error.message);
      });
    return () => {
      active = false;
    };
  }, [token]);
  return (
    <section className="page">
      <Eyebrow>SEGURANÇA</Eyebrow>
      <h1>{state}</h1>
      <button className="primary" onClick={onDone}>
        Continuar
      </button>
    </section>
  );
}

function App() {
  return (
    <ThemeProvider>
      <MuseumApp />
    </ThemeProvider>
  );
}

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("museu-user") || "null");
  } catch {
    localStorage.removeItem("museu-user");
    return null;
  }
}

function MuseumApp() {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const [screen, setScreen] = useState(() => location.hash.slice(1) || "guide");
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem("museu-token"));
  const [visitorToken, setVisitorToken] = useState(() =>
    localStorage.getItem("museu-visitor-token"),
  );
  const [visitorSessionChecked, setVisitorSessionChecked] = useState(
    () => !localStorage.getItem("museu-visitor-token"),
  );
  const [notice, setNotice] = useState("");
  const [noticeTarget, setNoticeTarget] = useState(null);
  const [cart, setCart] = useState([]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [pendingWrites, setPendingWrites] = useState(0);
  const [savingMessage, setSavingMessage] = useState("A guardar alterações…");
  const [menuOpen, setMenuOpen] = useState(() => window.innerWidth > 720);
  const desktopViewport = useRef(window.innerWidth > 720);
  const logoutStarted = useRef(false);
  const previousScreen = useRef(screen);
  const screenHistory = useRef([]);
  const guideReturnScreen = useRef(token ? "dashboard" : "login");
  const savingEvents = useRef(new Map());
  const invalidVisitorToken = useRef(null);

  const invalidateVisitorSession = useCallback(
    (expiredToken = visitorToken) => {
      if (!expiredToken || expiredToken !== visitorToken) return;
      if (invalidVisitorToken.current === expiredToken) return;
      invalidVisitorToken.current = expiredToken;
      localStorage.removeItem("museu-visitor-token");
      setVisitorToken(null);
      setVisitorSessionChecked(true);
      setNoticeTarget(null);
      setNotice(
        "A sessão da visita expirou. Inicie uma nova visita para guardar o progresso.",
      );
    },
    [visitorToken],
  );

  useEffect(() => {
    function startSaving(event) {
      const details = event.detail;
      savingEvents.current.set(details.key, details);
      const activeScope = [...savingEvents.current.values()].find(
        (item) => item.scope,
      );
      const { method, path } = details;
      const requestMessage = path?.includes("/orders/checkout")
        ? "A confirmar a encomenda…"
        : path?.includes("/auth/login")
          ? "A validar o acesso…"
          : method === "POST"
            ? "A criar e guardar…"
            : method === "DELETE"
              ? "A remover…"
              : "A guardar alterações…";
      setSavingMessage(
        activeScope?.message || details.message || requestMessage,
      );
      setPendingWrites(savingEvents.current.size);
    }
    function finishSaving(event) {
      savingEvents.current.delete(event.detail.key);
      const remainingEvents = [...savingEvents.current.values()];
      const activeScope = remainingEvents.find((item) => item.scope);
      const latestEvent = remainingEvents.at(-1);
      if (activeScope?.message) setSavingMessage(activeScope.message);
      else if (latestEvent?.message) setSavingMessage(latestEvent.message);
      else if (latestEvent?.path?.includes("/orders/checkout"))
        setSavingMessage("A confirmar a encomenda…");
      else if (latestEvent) setSavingMessage("A guardar alterações…");
      setPendingWrites(remainingEvents.length);
    }

    window.addEventListener("museum:mutation-start", startSaving);
    window.addEventListener("museum:mutation-end", finishSaving);
    return () => {
      window.removeEventListener("museum:mutation-start", startSaving);
      window.removeEventListener("museum:mutation-end", finishSaving);
    };
  }, []);

  useEffect(() => {
    if (!visitorToken || !screen.startsWith("guide")) return undefined;
    let active = true;
    api("/visitors/me", { token: visitorToken })
      .catch((error) => {
        if (error.status === 401) invalidateVisitorSession(visitorToken);
      })
      .finally(() => {
        if (active) setVisitorSessionChecked(true);
      });
    return () => {
      active = false;
    };
    // Validate a stored visitor session once when it is loaded or replaced.
  }, [visitorToken, screen, invalidateVisitorSession]);

  useEffect(() => {
    const change = () => {
      const next = window.location.hash.slice(1) || "guide";
      const previous = previousScreen.current;
      if (next.startsWith("guide") && !previous.startsWith("guide"))
        guideReturnScreen.current = previous;
      const historyIndex = screenHistory.current.lastIndexOf(next);
      if (historyIndex >= 0)
        screenHistory.current = screenHistory.current.slice(0, historyIndex);
      else if (next !== previous) screenHistory.current.push(previous);
      previousScreen.current = next;
      setScreen(next);
    };
    window.addEventListener("popstate", change);
    window.addEventListener("hashchange", change);
    if (token)
      api("/auth/me", { token })
        .then((data) => {
          const currentUser = data.utilizador;
          setUser(currentUser);
          localStorage.setItem("museu-user", JSON.stringify(currentUser));
        })
        .catch((error) => {
          if (error.status === 401 || error.status === 403) {
            localStorage.removeItem("museu-token");
            localStorage.removeItem("museu-user");
            setToken(null);
            setUser(null);
            setScreen("guide");
          } else {
            setNotice(
              `Não foi possível validar a sessão agora. Mantive a sessão guardada: ${error.message}`,
            );
          }
        });
    return () => {
      window.removeEventListener("popstate", change);
      window.removeEventListener("hashchange", change);
    };
    // The token is read once on mount; login/logout explicitly refreshes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const updateMenuForViewport = () => {
      const isDesktop = window.innerWidth > 720;
      if (isDesktop !== desktopViewport.current) {
        desktopViewport.current = isDesktop;
        setMenuOpen(isDesktop);
      }
    };
    window.addEventListener("resize", updateMenuForViewport);
    return () => window.removeEventListener("resize", updateMenuForViewport);
  }, []);

  useEffect(() => {
    if (
      screen.startsWith("guide") &&
      !previousScreen.current.startsWith("guide")
    ) {
      guideReturnScreen.current = previousScreen.current;
    }
    previousScreen.current = screen;
  }, [screen]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const role = user?.role;
    const isStaff = token && ["administrador", "gestor", "utilizador"].includes(role);
    const isVisitor = !token && visitorToken && visitorSessionChecked;
    if (!isStaff && !isVisitor) return undefined;

    let active = true;
    let checking = false;
    let failureShown = false;
    const tracker = createNotificationTracker();

    function openScreen(next) {
      window.history.pushState(null, "", `#${next}`);
      setScreen(next);
    }

    async function checkNotifications() {
      if (checking) return;
      checking = true;
      try {
        let notifications;
        if (isStaff) {
          const canSeeOrders = ["administrador", "gestor"].includes(role);
          const [conversationResult, orderResult] = await Promise.allSettled([
            api("/messages/conversas?pagina=1&limite=50", { token }),
            canSeeOrders
              ? api("/orders?pagina=1&limite=10", { token })
              : Promise.resolve({ encomendas: [] }),
          ]);
          if (conversationResult.status === "rejected")
            throw conversationResult.reason;
          const conversationData = conversationResult.value;
          const orders = orderResult.status === "fulfilled"
            ? orderResult.value.encomendas || []
            : undefined;
          notifications = updateStaffNotifications(
            { conversations: conversationData.conversas || [], orders },
            tracker,
          );
        } else {
          const [messageData, orderData] = await Promise.all([
            api("/messages/visitante?pagina=1&limite=50", { token: visitorToken }),
            api("/orders/minhas?pagina=1&limite=50", { token: visitorToken }),
          ]);
          notifications = updateVisitorNotifications(
            {
              messages: messageData.mensagens || [],
              orders: orderData.encomendas || [],
            },
            tracker,
          );
        }

        failureShown = false;
        const kinds = new Set(notifications.map((notification) => notification.tipo));
        if (kinds.has("mensagem") && kinds.has("encomenda")) {
          setNotice("Chegou uma nova mensagem de visitante e foi recebida uma nova encomenda.");
          setNoticeTarget(() => () => openScreen("messages"));
        } else if (kinds.has("resposta") && kinds.has("encomenda_pronta")) {
          setNotice("A equipa respondeu à sua mensagem e a encomenda está pronta para levantamento.");
          setNoticeTarget(() => () => openScreen("guide-chat"));
        } else if (kinds.has("mensagem")) {
          setNotice("Chegou uma nova mensagem de visitante.");
          setNoticeTarget(() => () => openScreen("messages"));
        } else if (kinds.has("encomenda")) {
          setNotice("Foi recebida uma nova encomenda.");
          setNoticeTarget(() => () => openScreen("orders"));
        } else if (kinds.has("resposta")) {
          setNotice("A equipa do museu respondeu à sua mensagem.");
          setNoticeTarget(() => () => openScreen("guide-chat"));
        } else if (kinds.has("encomenda_pronta")) {
          setNotice("A sua encomenda está pronta para levantamento.");
          setNoticeTarget(() => () => openScreen("guide-orders"));
        }
      } catch (error) {
        if (isVisitor && error.status === 401) {
          invalidateVisitorSession(visitorToken);
        } else if (active && !failureShown) {
          setNotice(`Não foi possível verificar notificações: ${error.message}`);
          failureShown = true;
        }
      } finally {
        checking = false;
      }
    }

    checkNotifications();
    const timer = window.setInterval(checkNotifications, 15000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token, visitorToken, visitorSessionChecked, user?.role, invalidateVisitorSession]);

  function navigate(next) {
    if (next === screen) return;
    if (window.innerWidth <= 720) setMenuOpen(false);
    if (next.startsWith("guide") && !screen.startsWith("guide"))
      guideReturnScreen.current = screen;
    const leavingAuthentication =
      next === "dashboard" && ["login", "register", "qr"].includes(screen);
    if (leavingAuthentication) {
      screenHistory.current = screenHistory.current.filter(
        (entry) => !["login", "register", "qr"].includes(entry),
      );
      window.history.replaceState(null, "", `#${next}`);
    } else {
      screenHistory.current.push(screen);
      window.history.pushState(null, "", `#${next}`);
    }
    previousScreen.current = next;
    setScreen(next);
  }

  function goBack() {
    const previous = screenHistory.current.pop();
    if (previous) {
      window.history.pushState(null, "", `#${previous}`);
      previousScreen.current = previous;
      setScreen(previous);
      return;
    }
    const fallback = screen.startsWith("qr-point=")
      ? "guide"
      : screen.startsWith("guide")
        ? guideReturnScreen.current
        : token
          ? "dashboard"
          : "guide";
    navigate(fallback === screen ? (token ? "dashboard" : "guide") : fallback);
  }

  function notify(message) {
    setNotice(message);
    setNoticeTarget(null);
  }

  async function signOut() {
    if (logoutStarted.current) return;
    logoutStarted.current = true;
    setLoggingOut(true);
    let logoutError = "";
    try {
      if (token) await api("/auth/logout", { token, method: "POST" });
    } catch (error) {
      logoutError = error.message;
    } finally {
      localStorage.removeItem("museu-token");
      localStorage.removeItem("museu-user");
      setToken(null);
      setUser(null);
      setLoggingOut(false);
      logoutStarted.current = false;
      navigate("guide");
    }
    if (logoutError)
      setNotice(
        `Sessão terminada neste dispositivo. O servidor não confirmou a revogação: ${logoutError}`,
      );
  }

  async function startVisit() {
    try {
      const data = await api("/visitors/iniciar", { method: "POST" });
      invalidVisitorToken.current = null;
      localStorage.setItem("museu-visitor-token", data.visitorToken);
      setVisitorSessionChecked(false);
      setVisitorToken(data.visitorToken);
      setNoticeTarget(null);
      setNotice(
        "A visita foi iniciada. O progresso fica guardado neste dispositivo.",
      );
      return data.visitorToken;
    } catch (error) {
      setNotice(error.message);
    }
    return null;
  }

  async function finishVisit() {
    if (!visitorToken) return false;

    try {
      const data = await api("/visitors/terminar", {
        token: visitorToken,
        method: "POST",
      });
      localStorage.removeItem("museu-visitor-token");
      setVisitorToken(null);
      setVisitorSessionChecked(true);
      setNoticeTarget(null);
      setNotice(data.mensagem || "A visita foi terminada.");
      return true;
    } catch (error) {
      if (error.status === 401) invalidateVisitorSession(visitorToken);
      else setNotice(error.message);
      return false;
    }
  }

  const role = user?.role;
  const isStaff = Boolean(user && token);
  const canManage = ["administrador", "gestor"].includes(role);
  const isGuideScreen = screen.startsWith("guide");
  const showStaffMenu =
    isStaff && !isGuideScreen && !["login", "register", "qr"].includes(screen);
  const goBackoffice = (key = "dashboard") =>
    isStaff ? navigate(key) : navigate("login");

  return (
    <div
      className={`app-shell ${showStaffMenu ? `backoffice ${menuOpen ? "" : "menu-collapsed"}` : "visitor"}`}
    >
      {showStaffMenu && (
        <button
          className="menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="backoffice-menu"
          aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
          title={menuOpen ? "Fechar menu" : "Abrir menu"}
        >
          <span aria-hidden="true">{menuOpen ? "×" : "☰"}</span>
        </button>
      )}
      {showStaffMenu && menuOpen && (
        <button
          className="menu-backdrop"
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      {showStaffMenu ? (
        <aside
          className={`sidebar ${menuOpen ? "menu-drawer-open" : ""}`}
          id="backoffice-menu"
        >
          <div className="sidebar-heading">
            <a
              className="brand"
              href="#dashboard"
              onClick={() => {
                if (window.innerWidth <= 720) setMenuOpen(false);
              }}
            >
              <img className="brand-mark" src="/Ultron%20Core.jpeg" alt="" />
              <span>
                <b>Ultron Core</b>
                <small>MUSEU DA IA</small>
              </span>
            </a>
            <button
              className="sidebar-menu-close"
              onClick={() => setMenuOpen(false)}
              aria-label="Fechar menu"
            >
              ×
            </button>
          </div>
          <p className="nav-caption">ESPAÇO DE GESTÃO</p>
          {navigationGroups.map((group) => {
            const items = navigation.filter(
              ([key]) =>
                group.items.includes(key) &&
                (role === "utilizador"
                  ? [
                      "points",
                      "routes",
                      "challenges",
                      "layouts",
                      "messages",
                    ].includes(key)
                  : key !== "accounts" || role === "administrador"),
            );
            if (!items.length) return null;
            return (
              <div className="nav-group" key={group.label}>
                <p className="nav-group-label">{group.label}</p>
                {items.map(([key, label, icon]) => (
                  <button
                    className={`nav-link ${screen === key ? "selected" : ""}`}
                    key={key}
                    onClick={() => navigate(key)}
                  >
                    <span>{icon}</span>
                    {label}
                  </button>
                ))}
              </div>
            );
          })}
          <div className="sidebar-bottom">
            <p>● Museu aberto · até às 18:00</p>
            <button onClick={() => navigate("guide")}>Guia público ↗</button>
            <button onClick={() => navigate("profile")}>
              {user.nome} · {role}
            </button>
            <button onClick={signOut} disabled={loggingOut}>
              {loggingOut ? "A terminar sessão…" : "Terminar sessão ↗"}
            </button>
          </div>
        </aside>
      ) : null}
      <main className="main-panel">
        <header className="topbar">
          <button
            className="back-button"
            onClick={goBack}
            aria-label="Voltar à página anterior"
            title="Voltar à página anterior"
          >
            <span aria-hidden="true">←</span>
            <span className="back-label">Voltar</span>
          </button>
          <a className="brand mobile-brand" href="#guide">
            <img className="brand-mark" src="/Ultron%20Core.jpeg" alt="" />
            <span>
              <b>Ultron Core</b>
              <small>MUSEU DA IA</small>
            </span>
          </a>
          <div className="crumb">
            {isStaff && !isGuideScreen
              ? "Ultron Core　/　Backoffice　/　"
              : "Ultron Core　/　Guia do visitante　/　"}
            {navigation.find(([key]) => key === screen)?.[1] || screen}
          </div>
          <div className="top-actions">
            <button className="plain-button" onClick={toggleTheme}>
              {theme === "light" ? "☼ Claro" : "☾ Escuro"}
            </button>
            {isStaff && !isGuideScreen ? (
              <button
                className="plain-button"
                onClick={() => navigate("messages")}
              >
                Notificações
              </button>
            ) : (
              <button className="plain-button" onClick={() => goBackoffice()}>
                Área de colaboradores ↗
              </button>
            )}
          </div>
        </header>
        {notice && (
          <div
            className="toast"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <span>{notice}</span>
            {noticeTarget && (
              <button
                className="toast-action"
                onClick={() => {
                  noticeTarget();
                  setNotice("");
                  setNoticeTarget(null);
                }}
              >
                {notice.toLowerCase().includes("mensagem")
                  ? "Abrir conversa"
                  : "Ver encomenda"}
              </button>
            )}
            <button
              className="toast-close"
              onClick={() => {
                setNotice("");
                setNoticeTarget(null);
              }}
              aria-label="Fechar notificação"
            >
              ×
            </button>
          </div>
        )}
        {screen === "login" && (
          <LoginPage
            onLogin={(data) => {
              setToken(data.token);
              setUser(data.utilizador);
              localStorage.setItem("museu-token", data.token);
              localStorage.setItem(
                "museu-user",
                JSON.stringify(data.utilizador),
              );
              navigate("dashboard");
            }}
            onRegister={() => navigate("register")}
            onVisitor={() => navigate("guide")}
            onQR={() => navigate("qr")}
            onForgotPassword={() => navigate("forgot-password")}
          />
        )}
        {screen === "forgot-password" && (
          <ForgotPasswordPage onBack={() => navigate("login")} />
        )}
        {screen.startsWith("reset-password?") && (
          <PasswordRecoveryPage
            token={new URLSearchParams(screen.split("?")[1] || "").get("token")}
            onDone={() => navigate("login")}
          />
        )}
        {screen.startsWith("confirm-email?") && (
          <EmailConfirmation
            token={new URLSearchParams(screen.split("?")[1] || "").get("token")}
            onDone={() => navigate("profile")}
          />
        )}
        {screen.startsWith("confirm-registration?") && (
          <RegistrationConfirmationPage
            token={new URLSearchParams(screen.split("?")[1] || "").get("token")}
            onDone={() => navigate("login")}
          />
        )}
        {screen === "register" && (
          <RegisterPage
            onBack={() => navigate("login")}
            onDone={(message) => {
              notify(message);
              navigate("login");
            }}
          />
        )}
        {isGuideScreen && (
          <GuidePage
            key={screen}
            visitorToken={visitorToken}
            onVisitorSessionInvalid={invalidateVisitorSession}
            startVisit={startVisit}
            finishVisit={finishVisit}
            cart={cart}
            setCart={setCart}
            notify={notify}
            onClose={() => navigate(guideReturnScreen.current)}
            initialTab={
              screen === "guide-chat"
                ? "Apoio"
                : screen === "guide-orders"
                  ? "Encomendas"
                  : screen === "guide-room"
                    ? "Salas"
                    : screen === "guide-qr"
                      ? "Ler QR"
                      : "Museu"
            }
          />
        )}
        {screen === "profile" && isStaff && (
          <ProfilePage
            token={token}
            user={user}
            notify={notify}
            onLogout={signOut}
            loggingOut={loggingOut}
          />
        )}
        {(screen === "qr" || screen.startsWith("qr?")) && (
          <QRLoginPage
            token={token}
            incomingToken={new URLSearchParams(screen.split("?")[1] || "").get(
              "token",
            )}
            onLogin={(data) => {
              setToken(data.token);
              setUser(data.utilizador);
              localStorage.setItem("museu-token", data.token);
              localStorage.setItem(
                "museu-user",
                JSON.stringify(data.utilizador),
              );
              navigate("dashboard");
            }}
          />
        )}
        {screen === "dashboard" && isStaff && canManage && (
          <DashboardPage token={token} />
        )}
        {screen === "accounts" && role === "administrador" && (
          <AccountsPage
            token={token}
            notify={notify}
            currentUserId={user?.id}
          />
        )}
        {screen === "satisfaction" && isStaff && canManage && (
          <SatisfactionPage token={token} />
        )}
        {resources[screen] &&
          screen !== "satisfaction" &&
          isStaff &&
          (canManage ||
            (role === "utilizador" &&
              ["points", "routes", "challenges", "layouts"].includes(
                screen,
              ))) &&
          (() => {
            const Page = resourcePages[screen];
            return (
              <Page
                key={screen}
                resource={resources[screen]}
                token={token}
                role={role}
                notify={notify}
              />
            );
          })()}
        {screen === "museum" && isStaff && canManage && (
          <MuseumPage token={token} notify={notify} />
        )}
        {screen === "messages" && isStaff && <MessagesPage token={token} />}
        {screen.startsWith("qr-point=") && (
          <QRPointPage
            tokenValue={screen.split("=")[1]}
            visitorToken={visitorToken}
            startVisit={startVisit}
          />
        )}
        {!isStaff &&
          !isGuideScreen &&
          !["login", "register", "qr"].includes(screen) &&
          !screen.startsWith("qr-point=") && (
            <LoginPage
              onLogin={(data) => {
                setToken(data.token);
                setUser(data.utilizador);
                localStorage.setItem("museu-token", data.token);
                localStorage.setItem(
                  "museu-user",
                  JSON.stringify(data.utilizador),
                );
                navigate("dashboard");
              }}
              onRegister={() => navigate("register")}
              onVisitor={() => navigate("guide")}
              onQR={() => navigate("qr")}
            />
          )}
        {isStaff &&
          !canManage &&
          !["profile", "guide", "messages"].includes(screen) &&
          !(
            role === "utilizador" &&
            ["points", "routes", "challenges", "layouts"].includes(screen)
          ) && (
            <section className="page">
              <Eyebrow>ESPAÇO DE COLABORAÇÃO</Eyebrow>
              <h1>Os seus rascunhos</h1>
              <p>
                A publicação e a gestão de contas e encomendas estão reservadas
                à equipa de gestão.
              </p>
              <button className="primary" onClick={() => navigate("points")}>
                Abrir conteúdos
              </button>
            </section>
          )}
      </main>
      {isStaff ? (
        <nav className="mobile-tabs">
          {canManage ? (
            <>
              <button onClick={() => navigate("dashboard")}>
                ◉<span>Visão geral</span>
              </button>
              <button onClick={() => navigate("points")}>
                ⌖<span>Pontos</span>
              </button>
              <button onClick={() => navigate("rooms")}>
                ▤<span>Salas</span>
              </button>
              <button onClick={() => navigate("messages")}>
                ◌<span>Chat</span>
              </button>
              <button onClick={() => navigate("profile")}>
                •••<span>Perfil</span>
              </button>
            </>
          ) : (
            <>
              <button onClick={() => navigate("points")}>
                ⌖<span>Pontos</span>
              </button>
              <button onClick={() => navigate("routes")}>
                ↗<span>Percursos</span>
              </button>
              <button onClick={() => navigate("challenges")}>
                ◇<span>Desafios</span>
              </button>
              <button onClick={() => navigate("messages")}>
                ◌<span>Chat</span>
              </button>
              <button onClick={() => navigate("profile")}>
                •••<span>Perfil</span>
              </button>
            </>
          )}
        </nav>
      ) : (
        !isGuideScreen && (
          <nav className="mobile-tabs">
            <button onClick={() => navigate("guide")}>
              ⌂<span>Museu</span>
            </button>
            <button onClick={() => navigate("guide-room")}>
              ⌕<span>Explorar</span>
            </button>
            <button onClick={() => navigate("guide-qr")}>
              ▣<span>Ler QR</span>
            </button>
            <button
              onClick={visitorToken ? () => navigate("guide") : startVisit}
            >
              ◉<span>Visita</span>
            </button>
            <button onClick={() => navigate("login")}>
              •••<span>Mais</span>
            </button>
          </nav>
        )
      )}
      <UltronSaving active={pendingWrites > 0} message={savingMessage} />
    </div>
  );
}

export default App;
