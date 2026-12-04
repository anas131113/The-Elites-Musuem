"""Cyber Escape Challenge : module Flask a integrer dans l'application principale.

Les reponses ne quittent jamais le serveur : le navigateur envoie sa proposition,
le serveur repond "correct" ou "incorrect" et garde la progression en session signee.
"""
import hmac
import os
import secrets
import time

from flask import Flask, Response, jsonify, render_template, request, session

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "dev-only-change-me")
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")

# Personnalisation : relie le jeu au contexte de votre site (critere obligatoire du defi)
SITE_NAME = os.environ.get("SITE_NAME", "notre application")
FLAG = os.environ.get("FLAG", "NDI{NUIT_BLANCHE_RESOLUE}")

DOORS = [
    {
        "title": "Portail 1 : Cryptographie",
        "brief": f"Un pirate a verrouillé {SITE_NAME}. Il a laissé ce message sur le serveur. "
                 "Retrouvez le mot de passe du premier portail.",
        "payload": "T2QgZm9oIGdoIG9kIHNydXdoIGh2dyBPWFBMSFVI",
        "links": [],
        "answer": "LUMIERE",
        "hint": "Ça ressemble à du Base64. Une fois décodé, le texte a un décalage de César.",
    },
    {
        "title": "Portail 2 : Sécurité web",
        "brief": "Le pirate a laissé une fausse page d'administration. Trouvez ce qu'il y cache.",
        "payload": None,
        "links": [{"label": "Ouvrir la page d'administration piratée", "href": "/admin-fake"}],
        "answer": "OMBRE",
        "hint": "Le code source d'une page contient plus que ce qu'on voit. Essayez Ctrl+U.",
    },
    {
        "title": "Portail 3 : Forensique numérique",
        "brief": "Voici le journal de connexion du serveur. Quelle est l'adresse IP du pirate ?",
        "payload": None,
        "links": [{"label": "Consulter le journal auth.log", "href": "/api/auth-log"}],
        "answer": "203.0.113.42",
        "hint": "Cherchez l'IP qui échoue beaucoup de fois, puis réussit.",
    },
]


def build_auth_log() -> str:
    lines, pid = [], 1000

    def add(t, status, user, ip):
        nonlocal pid
        pid += 7
        verb = "Accepted" if status else "Failed"
        lines.append(f"Dec  3 {t} srv sshd[{pid}]: {verb} password for {user} from {ip} "
                     f"port {40000 + pid} ssh2")

    add("02:10:11", True, "alice", "198.51.100.23")
    add("02:31:45", False, "bob", "198.51.100.8")
    add("02:31:58", True, "bob", "198.51.100.8")
    add("02:47:20", False, "root", "192.0.2.77")
    add("02:47:26", False, "root", "192.0.2.77")
    add("03:02:03", False, "alice", "198.51.100.23")
    add("03:02:09", True, "alice", "198.51.100.23")
    for s in range(8):
        add(f"03:14:{2 + s * 3:02d}", False, "admin", "203.0.113.42")
    add("03:14:31", True, "admin", "203.0.113.42")
    add("03:20:55", True, "bob", "198.51.100.8")
    add("03:41:12", False, "test", "192.0.2.77")
    return "\n".join(lines) + "\n"


AUTH_LOG = build_auth_log()


def solved() -> int:
    return int(session.get("solved", 0))


def norm(s: str) -> str:
    return "".join(s.split()).upper()


@app.get("/")
def index():
    return render_template("index.html", site_name=SITE_NAME)


@app.get("/api/state")
def state():
    n = solved()
    doors = []
    for i, d in enumerate(DOORS):
        status = "solved" if i < n else "open" if i == n else "locked"
        item = {"title": d["title"], "status": status}
        if status != "locked":
            item.update(brief=d["brief"], payload=d["payload"], links=d["links"])
        doors.append(item)
    return jsonify(solved=n, doors=doors, flag=FLAG if n >= len(DOORS) else None)


@app.post("/api/answer")
def answer():
    data = request.get_json(silent=True) or {}
    door, ans = data.get("door"), data.get("answer", "")
    if not isinstance(door, int) or not isinstance(ans, str) or len(ans) > 64:
        return jsonify(error="Requête invalide."), 400
    n = solved()
    if door != n + 1 or door > len(DOORS):
        return jsonify(error="Cette porte n'est pas accessible."), 403
    now = time.time()
    if now - session.get("last", 0) < 1.0:
        return jsonify(error="Trop rapide : attendez une seconde."), 429
    session["last"] = now
    if hmac.compare_digest(norm(ans), norm(DOORS[n]["answer"])):
        session["solved"] = n + 1
        return jsonify(correct=True)
    return jsonify(correct=False)


@app.post("/api/reset")
def reset():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/hint/<int:door>")
def hint(door):
    if door != solved() + 1 or door > len(DOORS):
        return jsonify(error="Cette porte n'est pas accessible."), 403
    return jsonify(hint=DOORS[door - 1]["hint"])


def locked_page():
    return Response("Accès refusé : ouvrez d'abord la porte précédente.", 403)


@app.get("/admin-fake")
def admin_fake():
    return render_template("admin_fake.html", site_name=SITE_NAME) if solved() >= 1 else locked_page()


@app.get("/sauvegarde-2026.txt")
def backup():
    if solved() < 1:
        return locked_page()
    return Response("sauvegarde automatique\nmot de passe porte 2 : OMBRE\n", mimetype="text/plain")


@app.get("/robots.txt")
def robots():
    return Response("User-agent: *\nDisallow: /sauvegarde-2026.txt\n", mimetype="text/plain")


@app.get("/api/auth-log")
def auth_log():
    return Response(AUTH_LOG, mimetype="text/plain") if solved() >= 2 else locked_page()


if __name__ == "__main__":
    app.run(debug=True, port=5000)
