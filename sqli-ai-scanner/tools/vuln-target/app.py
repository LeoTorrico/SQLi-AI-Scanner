"""
Objetivo DELIBERADAMENTE VULNERABLE a SQL Injection, solo para pruebas locales
del prototipo (no exponer a la red). Concatena la entrada del usuario en la consulta.
"""
import sqlite3
from flask import Flask, request, jsonify

app = Flask(__name__)


def get_db():
    con = sqlite3.connect(":memory:")
    cur = con.cursor()
    cur.execute("CREATE TABLE products (id INTEGER, name TEXT, price REAL)")
    cur.executemany(
        "INSERT INTO products VALUES (?,?,?)",
        [(1, "Teclado", 25.0), (2, "Mouse", 15.0), (3, "Monitor", 120.0)],
    )
    con.commit()
    return con


@app.route("/product")
def product():
    pid = request.args.get("id", "1")
    con = get_db()
    cur = con.cursor()
    # VULNERABLE a propósito: concatenación directa de la entrada del usuario.
    query = "SELECT id, name, price FROM products WHERE id = " + pid
    try:
        cur.execute(query)
        rows = cur.fetchall()
        return jsonify({"ok": True, "rows": rows})
    except Exception as e:
        # Devuelve el error de SQL (habilita detección error-based).
        return jsonify({"ok": False, "error": str(e)}), 500


@app.route("/")
def index():
    return "vuln target up"


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000)
